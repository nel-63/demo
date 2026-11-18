import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { auditEntries, resetFakePrisma, type FakePrisma } from "../helpers/fake-prisma";
import { ADMIN, SUPERVISOR, jsonRequest, read } from "../helpers/http";
import { GET, POST } from "@/app/api/product-catalog/route";
import { PATCH, DELETE } from "@/app/api/product-catalog/[id]/route";

vi.mock("@/lib/prisma", async () => {
  const { createFakePrisma } = await import("../helpers/fake-prisma");
  return { prisma: createFakePrisma() };
});
vi.mock("@/lib/auth", () => ({ getCurrentUser: vi.fn() }));

const db = prisma as unknown as FakePrisma;
const context = { params: Promise.resolve({ id: "cat-1" }) };
const create = (body: Record<string, unknown>) =>
  POST(jsonRequest("/api/product-catalog", "POST", body));

beforeEach(() => {
  resetFakePrisma(db);
  vi.mocked(getCurrentUser).mockResolvedValue(ADMIN);
  db.productCatalog.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
    id: "cat-1", ...data,
  }));
});

describe("catalogue des produits terrestres", () => {
  it("crée un produit avec son type et trace l'action", async () => {
    const result = await read(await create({ name: "  Riz blanc ", type: "Agricole" }));
    expect(result.status).toBe(201);
    expect(db.productCatalog.create.mock.calls[0][0].data).toEqual({
      name: "Riz blanc", normalizedName: "riz blanc", type: "Agricole", isActive: true,
    });
    expect(auditEntries(db)[0]).toMatchObject({ action: "CREATE", entityType: "ProductCatalog" });
  });

  it.each([
    ["type absent", { name: "Riz", type: "" }],
    ["type inconnu", { name: "Riz", type: "Céréale" }],
    ["nom vide", { name: "  ", type: "Agricole" }],
    ["nom trop long", { name: "x".repeat(151), type: "Agricole" }],
  ])("refuse : %s", async (_label, body) => {
    expect((await read(await create(body))).status).toBe(400);
    expect(db.productCatalog.create).not.toHaveBeenCalled();
  });

  it("refuse un doublon (accents et casse ignorés)", async () => {
    db.productCatalog.findUnique.mockResolvedValue({ id: "cat-9" });
    expect((await read(await create({ name: "BÉTAIL", type: "Élevage" }))).status).toBe(409);
    expect(db.productCatalog.findUnique.mock.calls[0][0]).toEqual({ where: { normalizedName: "betail" } });
  });

  it("réserve la création et la modification à l'administrateur", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(SUPERVISOR);
    expect((await read(await create({ name: "Riz", type: "Agricole" }))).status).toBe(403);
    expect((await read(await PATCH(jsonRequest("/api/product-catalog/cat-1", "PATCH", { isActive: false }), context))).status).toBe(403);
    expect((await read(await DELETE(new Request("http://localhost"), context))).status).toBe(403);
    expect(db.productCatalog.create).not.toHaveBeenCalled();
  });

  it("ne montre au régisseur que les produits actifs", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(SUPERVISOR);
    db.productCatalog.findMany.mockResolvedValue([]);
    expect((await read(await GET(new Request("http://localhost/api/product-catalog")))).status).toBe(200);
    expect(db.productCatalog.findMany.mock.calls[0][0].where).toMatchObject({ isActive: true });
  });

  it("montre à l'administrateur tous les produits", async () => {
    db.productCatalog.findMany.mockResolvedValue([]);
    await GET(new Request("http://localhost/api/product-catalog"));
    expect(db.productCatalog.findMany.mock.calls[0][0].where).not.toHaveProperty("isActive");
  });

  it("modifie le type d'un produit et refuse un type invalide", async () => {
    db.productCatalog.findUnique.mockResolvedValue({
      id: "cat-1", name: "Riz", normalizedName: "riz", type: "Agricole", isActive: true,
    });
    db.productCatalog.update.mockResolvedValue({ id: "cat-1" });
    const ok = await PATCH(jsonRequest("/api/product-catalog/cat-1", "PATCH", { type: "Locaux" }), context);
    expect((await read(ok)).status).toBe(200);
    const bad = await PATCH(jsonRequest("/api/product-catalog/cat-1", "PATCH", { type: "Autre" }), context);
    expect((await read(bad)).status).toBe(400);
  });
});
