import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isProductType } from "@/lib/product-types";
import { normalizeProductName, parseUnitPrice } from "@/lib/product-catalog";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: "Connexion requise." }, { status: 401 });
  if (user.role !== "ADMIN") {
    return NextResponse.json({ message: "Accès réservé à l'administrateur." }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const body: unknown = await request.json().catch(() => null);
    const data = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    if (Object.keys(data).length === 0) {
      return NextResponse.json({ message: "Aucune modification à enregistrer." }, { status: 400 });
    }

    const current = await prisma.productCatalog.findUnique({ where: { id } });
    if (!current) return NextResponse.json({ message: "Produit introuvable." }, { status: 404 });

    const name = typeof data.name === "string" ? data.name.trim() : current.name;
    const type = typeof data.type === "string" ? data.type.trim() : current.type;
    const unitPrice = data.unitPrice !== undefined ? parseUnitPrice(data.unitPrice) : current.unitPrice.toString();
    const isActive = typeof data.isActive === "boolean" ? data.isActive : current.isActive;

    if (!name || name.length > 150) {
      return NextResponse.json({ message: "Le nom du produit est invalide." }, { status: 400 });
    }
    if (!isProductType(type)) {
      return NextResponse.json({ message: "Choisissez un type de produit valide." }, { status: 400 });
    }
    if (!unitPrice) {
      return NextResponse.json({ message: "Le prix du produit (MGA/kg) est invalide." }, { status: 400 });
    }

    const normalizedName = normalizeProductName(name);
    if (normalizedName !== current.normalizedName) {
      const duplicate = await prisma.productCatalog.findUnique({ where: { normalizedName } });
      if (duplicate) {
        return NextResponse.json({ message: "Ce produit existe déjà dans le catalogue." }, { status: 409 });
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const item = await tx.productCatalog.update({
        where: { id },
        data: { name, normalizedName, type, unitPrice, isActive },
      });
      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: "UPDATE",
          entityType: "ProductCatalog",
          entityId: id,
          details: {
            before: { name: current.name, type: current.type, unitPrice: current.unitPrice.toString(), isActive: current.isActive },
            after: { name, type, unitPrice, isActive },
          },
        },
      });
      return item;
    });

    // Les passages déjà enregistrés gardent le nom et le type d'origine.
    return NextResponse.json({ ok: true, product: { ...updated, unitPrice: updated.unitPrice.toString() } });
  } catch (error) {
    console.error("Product catalog update failed:", error);
    return NextResponse.json({ message: "Impossible de modifier le produit." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: "Connexion requise." }, { status: 401 });
  if (user.role !== "ADMIN") {
    return NextResponse.json({ message: "Accès réservé à l'administrateur." }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const current = await prisma.productCatalog.findUnique({ where: { id } });
    if (!current) return NextResponse.json({ message: "Produit introuvable." }, { status: 404 });

    const updated = await prisma.$transaction(async (tx) => {
      const item = await tx.productCatalog.update({ where: { id }, data: { isActive: false } });
      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: "DEACTIVATE",
          entityType: "ProductCatalog",
          entityId: id,
          details: { before: { isActive: current.isActive }, after: { isActive: false } },
        },
      });
      return item;
    });

    return NextResponse.json({
      ok: true,
      product: { ...updated, unitPrice: updated.unitPrice.toString() },
      message: "Produit désactivé sans suppression physique.",
    });
  } catch (error) {
    console.error("Product catalog deactivation failed:", error);
    return NextResponse.json({ message: "Impossible de désactiver le produit." }, { status: 500 });
  }
}
