import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateMaritimeTotals } from "@/lib/maritime-declarations";
import { PageSkeleton } from "../skeleton";
import { PageHeader } from "../ui";
import MaritimeStatsTabs from "../maritime-stats-tabs";
import StatsExplorer, { type StatDimension, type StatRow } from "../stats-explorer";

export default function MaritimeStatisticsPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={0} />}>
      <MaritimeStatistics />
    </Suspense>
  );
}

async function MaritimeStatistics() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/dashboard");

  const declarations = await prisma.maritimeDeclaration.findMany({
    orderBy: { arrivalDate: "desc" },
    select: {
      id: true,
      companyName: true,
      boatName: true,
      captainName: true,
      arrivalDate: true,
      departureDate: true,
      products: { select: { productType: true, quantity: true, unitPrice: true } },
    },
  });

  // Une ligne par produit déclaré (montant = quantité × prix unitaire). Une déclaration sans
  // produit garde une ligne à zéro pour que le bateau soit tout de même compté.
  const rows: StatRow[] = declarations.flatMap((declaration) => {
    const totals = calculateMaritimeTotals(declaration.products.map((product) => ({
      quantity: product.quantity.toString(),
      unitPrice: product.unitPrice.toString(),
    })));
    const base = {
      ref: declaration.id,
      date: declaration.arrivalDate.toISOString().slice(0, 10),
    };
    const dims = {
      company: declaration.companyName,
      boat: declaration.boatName,
      captain: declaration.captainName,
      status: declaration.departureDate ? "Session clôturée" : "Session active",
    };
    if (declaration.products.length === 0) {
      return [{ ...base, amount: 0, quantity: 0, dims: { ...dims, product: "Aucun produit" } }];
    }
    return declaration.products.map((product, index) => ({
      ...base,
      amount: Number(totals.lineTotals[index] ?? 0),
      quantity: Number(product.quantity),
      dims: { ...dims, product: product.productType },
    }));
  });

  const dimensions: StatDimension[] = [
    { key: "company", label: "Société" },
    { key: "boat", label: "Bateau" },
    { key: "product", label: "Produit" },
    { key: "captain", label: "Commandant" },
    { key: "status", label: "Statut de la session" },
  ];

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Statistiques maritimes"
        description="Les montants des produits déclarés par les bateaux, sessions clôturées comprises. Les dates sont celles d'arrivée."
      />
      <MaritimeStatsTabs current="charts" />
      {rows.length === 0 ? (
        <p className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-10 text-center text-slate-700">
          Aucune information maritime enregistrée.
        </p>
      ) : (
        <StatsExplorer
          rows={rows}
          dimensions={dimensions}
          currency="Ar"
          quantity={{ label: "Quantité", unit: "kg", digits: 0 }}
          entity={{ singular: "bateau", plural: "bateaux" }}
          defaultDimension="company"
        />
      )}
    </div>
  );
}
