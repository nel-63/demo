import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isProductType, PRODUCT_TYPES } from "@/lib/product-types";
import { normalizeProductName, parseUnitPrice } from "@/lib/product-catalog";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: "Connexion requise." }, { status: 401 });
  const isAdmin = user.role === "ADMIN";
  if (!isAdmin && user.role !== "SUPERVISOR") {
    return NextResponse.json({ message: "Accès refusé." }, { status: 403 });
  }

  try {
    const url = new URL(request.url);
    const q = (url.searchParams.get("q") ?? "").trim().slice(0, 100);
    const type = (url.searchParams.get("type") ?? "").trim();
    const where = {
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" as const } },
              { normalizedName: { contains: normalizeProductName(q), mode: "insensitive" as const } },
            ],
          }
        : {}),
      ...(isProductType(type) ? { type } : {}),
      // Un régisseur ne voit que les produits actifs.
      ...(isAdmin ? {} : { isActive: true }),
    };

    const items = await prisma.productCatalog.findMany({
      where,
      orderBy: [{ type: "asc" }, { name: "asc" }],
      select: { id: true, name: true, type: true, unitPrice: true, isActive: true, createdAt: true, updatedAt: true },
    });
    return NextResponse.json({
      products: items.map((item) => ({ ...item, unitPrice: item.unitPrice.toString() })),
    });
  } catch (error) {
    console.error("Product catalog list failed:", error);
    return NextResponse.json({ message: "Impossible de charger les produits." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: "Connexion requise." }, { status: 401 });
  if (user.role !== "ADMIN") {
    return NextResponse.json({ message: "Accès réservé à l'administrateur." }, { status: 403 });
  }

  try {
    const body: unknown = await request.json().catch(() => null);
    const data = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const name = typeof data.name === "string" ? data.name.trim() : "";
    const type = typeof data.type === "string" ? data.type.trim() : "";
    const unitPrice = parseUnitPrice(data.unitPrice);
    const isActive = typeof data.isActive === "boolean" ? data.isActive : true;

    if (!name || name.length > 150) {
      return NextResponse.json({ message: "Le nom du produit est obligatoire (150 caractères maximum)." }, { status: 400 });
    }
    if (!isProductType(type)) {
      return NextResponse.json(
        { message: `Choisissez un type de produit valide : ${PRODUCT_TYPES.join(", ")}.` },
        { status: 400 },
      );
    }

    if (!unitPrice) {
      return NextResponse.json(
        { message: "Le prix du produit (MGA/kg) est obligatoire, avec au maximum deux décimales." },
        { status: 400 },
      );
    }

    const normalizedName = normalizeProductName(name);
    const existing = await prisma.productCatalog.findUnique({ where: { normalizedName } });
    if (existing) {
      return NextResponse.json({ message: "Ce produit existe déjà dans le catalogue." }, { status: 409 });
    }

    const created = await prisma.$transaction(async (tx) => {
      const item = await tx.productCatalog.create({
        data: { name, normalizedName, type, unitPrice, isActive },
      });
      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: "CREATE",
          entityType: "ProductCatalog",
          entityId: item.id,
          details: { name, type, unitPrice, isActive },
        },
      });
      return item;
    });

    return NextResponse.json(
      { ok: true, product: { ...created, unitPrice: created.unitPrice.toString() } },
      { status: 201 },
    );
  } catch (error) {
    console.error("Product catalog creation failed:", error);
    return NextResponse.json({ message: "Impossible de créer le produit." }, { status: 500 });
  }
}
