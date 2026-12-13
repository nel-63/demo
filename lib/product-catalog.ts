import type { Prisma } from "@/app/generated/prisma/client";

export function normalizeProductName(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

// Prix en MGA/kg : nombre positif ou nul, deux décimales au maximum.
export function parseUnitPrice(value: unknown): string | null {
  const trimmed = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim() : "";
  if (!/^\d{1,12}(?:\.\d{1,2})?$/.test(trimmed)) return null;
  return trimmed;
}

export type CatalogProduct = { id: string; name: string; type: string; unitPrice: string };

// Retrouve un produit actif du catalogue : son nom et son type font foi.
export async function findActiveCatalogProduct(
  tx: Pick<Prisma.TransactionClient, "productCatalog">,
  id: string,
): Promise<CatalogProduct | null> {
  if (!id) return null;
  const item = await tx.productCatalog.findUnique({
    where: { id },
    select: { id: true, name: true, type: true, unitPrice: true, isActive: true },
  });
  if (!item || !item.isActive) return null;
  return { id: item.id, name: item.name, type: item.type, unitPrice: String(item.unitPrice) };
}
