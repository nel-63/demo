import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ALL_PAYMENT_METHOD_LABELS } from "@/lib/audit";
import { PageSkeleton } from "../skeleton";
import { PageHeader } from "../ui";
import StatsExplorer, { type StatDimension, type StatRow } from "../stats-explorer";

// Date du jour du passage, dans le fuseau de Madagascar (AAAA-MM-JJ).
const dayFormatter = new Intl.DateTimeFormat("en-CA", {
  year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Indian/Antananarivo",
});

export default function StatisticsPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={0} />}>
      <Statistics />
    </Suspense>
  );
}

async function Statistics() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const isAdmin = user.role === "ADMIN";
  if (!isAdmin && user.role !== "SUPERVISOR") redirect("/dashboard");

  // Un régisseur voit les chiffres de son lieu ; l'administrateur voit tous les lieux.
  let locationId: string | null = null;
  let locationName: string | null = null;
  if (!isAdmin) {
    const profile = await prisma.supervisor.findUnique({
      where: { userId: user.id },
      select: { locationId: true, assignedLocation: { select: { name: true, deletedAt: true } } },
    });
    if (!profile?.locationId || profile.assignedLocation?.deletedAt) {
      return (
        <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-bold">Aucun lieu affecté</h1>
          <p className="mt-3 text-slate-700">Contactez l&apos;administrateur pour associer votre compte à un lieu.</p>
        </section>
      );
    }
    locationId = profile.locationId;
    locationName = profile.assignedLocation?.name ?? null;
  }

  const passages = await prisma.passage.findMany({
    where: {
      deletedAt: null,
      assignedLocation: { is: { deletedAt: null } },
      ...(locationId ? { locationId } : {}),
    },
    orderBy: { assignedAt: "desc" },
    select: {
      id: true,
      assignedAt: true,
      origin: true,
      destination: true,
      product: { select: { name: true, type: true, tonnage: true } },
      supervisor: { select: { user: { select: { firstName: true, lastName: true } } } },
      assignedLocation: { select: { name: true } },
      payment: { select: { paymentMethod: true, amountDue: true, deletedAt: true } },
    },
  });

  const rows: StatRow[] = passages.map((passage) => {
    const payment = passage.payment && !passage.payment.deletedAt ? passage.payment : null;
    return {
      ref: passage.id,
      date: dayFormatter.format(passage.assignedAt),
      amount: payment ? Number(payment.amountDue) : 0,
      quantity: Number(passage.product.tonnage),
      dims: {
        supervisor: `${passage.supervisor.user.firstName} ${passage.supervisor.user.lastName}`.trim(),
        location: passage.assignedLocation?.name ?? "—",
        product: passage.product.name,
        productType: passage.product.type,
        origin: passage.origin,
        destination: passage.destination,
        method: payment ? ALL_PAYMENT_METHOD_LABELS[payment.paymentMethod] ?? payment.paymentMethod : "—",
      },
    };
  });

  const dimensions: StatDimension[] = [
    { key: "supervisor", label: "Régisseur" },
    ...(isAdmin ? [{ key: "location", label: "Lieu" }] : []),
    { key: "product", label: "Produit" },
    { key: "productType", label: "Type de produit" },
    { key: "origin", label: "Origine" },
    { key: "destination", label: "Destination" },
    { key: "method", label: "Mode de paiement" },
  ];

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Statistiques des passages"
        description={
          isAdmin
            ? "Les paiements des passages, tous lieux et tous régisseurs. Changez le regroupement pour voir les chiffres sous un autre angle."
            : `Les paiements des passages${locationName ? ` du lieu ${locationName}` : ""}, tous régisseurs du lieu confondus.`
        }
      />
      {rows.length === 0 ? (
        <p className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-10 text-center text-slate-700">
          Aucun passage enregistré pour le moment.
        </p>
      ) : (
        <StatsExplorer
          rows={rows}
          dimensions={dimensions}
          currency="MGA"
          quantity={{ label: "Tonnage", unit: "t", digits: 2 }}
          entity={{ singular: "passage", plural: "passages" }}
          defaultDimension={isAdmin ? "location" : "product"}
        />
      )}
    </div>
  );
}
