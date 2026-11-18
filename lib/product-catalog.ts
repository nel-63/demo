import type { Prisma } from "@/app/generated/prisma/client";

export function normalizeProductName(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export type CatalogProduct = { id: string; name: string; type: string };

// Retrouve un produit actif du catalogue : son nom et son type font foi.
export async function findActiveCatalogProduct(
  tx: Pick<Prisma.TransactionClient, "productCatalog">,
  id: string,
): Promise<CatalogProduct | null> {
  if (!id) return null;
  const item = await tx.productCatalog.findUnique({
    where: { id },
    select: { id: true, name: true, type: true, isActive: true },
  });
  if (!item || !item.isActive) return null;
  return { id: item.id, name: item.name, type: item.type };
}
