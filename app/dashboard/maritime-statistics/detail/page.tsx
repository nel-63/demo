import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateMaritimeTotals, formatMaritimeAmount } from "@/lib/maritime-declarations";
import { MARITIME_DECLARATIONS_PAGE_SIZE, resolvePage } from "@/lib/pagination";
import Pager from "../../pager";
import { readParam, type SearchParams } from "../../search-params";
import { Mail, Package, Phone, Scale, Ship, UserRound } from "lucide-react";
import { PageSkeleton } from "../../skeleton";
import ListFilters from "../../list-filters";
import { InfoItem, PageHeader, StatusBadge } from "../../ui";
import MaritimeStatsTabs from "../../maritime-stats-tabs";

export default function MaritimeStatisticsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <Suspense fallback={<PageSkeleton cards={0} />}>
      <MaritimeStatistics searchParams={searchParams} />
    </Suspense>
  );
}

async function MaritimeStatistics({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/dashboard");

  const params = await searchParams;
  const q = readParam(params, "q").trim().slice(0, 100);
  const where = q
    ? {
        OR: [
          { companyName: { contains: q, mode: "insensitive" as const } },
          { boatName: { contains: q, mode: "insensitive" as const } },
          { boatRegistration: { contains: q, mode: "insensitive" as const } },
          { captainName: { contains: q, mode: "insensitive" as const } },
          { captainPhone: { contains: q, mode: "insensitive" as const } },
          { captainEmail: { contains: q, mode: "insensitive" as const } },
          { maritimeUser: { user: { email: { contains: q, mode: "insensitive" as const } } } },
          { maritimeUser: { contactPhone: { contains: q, mode: "insensitive" as const } } },
        ],
      }
    : undefined;
  const total = await prisma.maritimeDeclaration.count({ where });
  const { page, totalPages } = resolvePage(
    readParam(params, "page"),
    total,
    MARITIME_DECLARATIONS_PAGE_SIZE,
  );
  const declarations = await prisma.maritimeDeclaration.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * MARITIME_DECLARATIONS_PAGE_SIZE,
    take: MARITIME_DECLARATIONS_PAGE_SIZE,
    select: {
      id: true,
      companyName: true,
      boatName: true,
      boatRegistration: true,
      boatCapacity: true,
      captainName: true,
      captainPhone: true,
      captainEmail: true,
      originDepartureDate: true,
      arrivalDate: true,
      departureDate: true,
      products: {
        orderBy: { createdAt: "asc" },
        select: { id: true, productType: true, quantity: true, unitPrice: true },
      },
      maritimeUser: {
        select: {
          contactPhone: true,
          user: { select: { email: true, phoneNumber: true } },
        },
      },
    },
  });
  const dateFormatter = new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeZone: "Indian/Antananarivo",
  });
  const basePath = q
    ? `/dashboard/maritime-statistics/detail?q=${encodeURIComponent(q)}`
    : "/dashboard/maritime-statistics/detail";

  const activeCount = declarations.filter((declaration) => !declaration.departureDate).length;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Statistiques maritimes"
        description="Tous les bateaux et leurs produits, sessions clôturées comprises."
      >
        <p className="rounded-xl bg-white px-4 py-2 text-sm text-slate-700 shadow-sm ring-1 ring-slate-200">
          <span className="font-bold text-slate-900">{total}</span> bateau{total > 1 ? "x" : ""}
          {declarations.length > 0 && <> · <span className="font-bold text-emerald-700">{activeCount}</span> actif{activeCount > 1 ? "s" : ""} sur cette page</>}
        </p>
      </PageHeader>

      <MaritimeStatsTabs current="detail" />

      <ListFilters action="/dashboard/maritime-statistics/detail" q={q} placeholder="Société, bateau, commandant ou contact" filters={[]} />

      <Pager
        basePath={basePath}
        page={page}
        pageCount={totalPages}
        total={total}
        totalLabel="bateaux"
        ariaLabel="Pagination des statistiques maritimes"
      />

      {declarations.length === 0 ? (
        <p className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-10 text-center text-slate-700">
          {q ? "Aucun bateau ne correspond à cette recherche." : "Aucune information maritime enregistrée."}
        </p>
      ) : (
        <div className="space-y-5">
          {declarations.map((declaration) => {
            const totals = calculateMaritimeTotals(declaration.products.map((product) => ({
              quantity: product.quantity.toString(),
              unitPrice: product.unitPrice.toString(),
            })));
            const closed = Boolean(declaration.departureDate);

            return (
              <article key={declaration.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 p-5">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                      <Ship className="size-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-semibold text-slate-900">{declaration.boatName}</h2>
                      <p className="text-sm text-slate-700">{declaration.companyName} · {declaration.boatRegistration}</p>
                    </div>
                  </div>
                  <StatusBadge tone={closed ? "neutral" : "success"}>{closed ? "Session clôturée" : "Session active"}</StatusBadge>
                </header>

                {/* Trajet : trois étapes, la dernière reste « en cours » tant que le bateau n'est pas parti */}
                <ol className="grid gap-px bg-slate-200 sm:grid-cols-3" aria-label="Étapes du passage">
                  {[
                    { label: "Départ du port d'origine", value: dateFormatter.format(declaration.originDepartureDate) },
                    { label: "Arrivée ici", value: dateFormatter.format(declaration.arrivalDate) },
                    { label: "Départ d'ici", value: declaration.departureDate ? dateFormatter.format(declaration.departureDate) : "En cours" },
                  ].map((step) => (
                    <li key={step.label} className="bg-slate-50 px-5 py-3">
                      <p className="text-xs text-slate-600">{step.label}</p>
                      <p className={`font-semibold ${step.value === "En cours" ? "text-emerald-700" : "text-slate-900"}`}>{step.value}</p>
                    </li>
                  ))}
                </ol>

                <dl className="grid gap-5 p-5 sm:grid-cols-2 lg:grid-cols-4">
                  <InfoItem icon={Scale} label="Capacité">{declaration.boatCapacity.toString()} t</InfoItem>
                  <InfoItem icon={UserRound} label="Commandant">{declaration.captainName}</InfoItem>
                  <InfoItem icon={Phone} label="Contact du commandant">
                    {declaration.captainPhone ?? "—"}
                    {declaration.captainEmail && <span className="block font-normal text-slate-700">{declaration.captainEmail}</span>}
                  </InfoItem>
                  <InfoItem icon={Mail} label="Contact du compte">
                    {declaration.maritimeUser.user.email ?? "—"}
                    <span className="block font-normal text-slate-700">{declaration.maritimeUser.contactPhone ?? declaration.maritimeUser.user.phoneNumber ?? "—"}</span>
                  </InfoItem>
                </dl>

                <div className="border-t border-slate-200 p-5">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h3 className="flex items-center gap-2 font-semibold text-slate-900">
                      <Package className="size-4 text-slate-600" aria-hidden="true" />
                      Produits ({declaration.products.length})
                    </h3>
                    {declaration.products.length > 0 && (
                      <p className="text-sm text-slate-700">Total <span className="text-lg font-bold tabular-nums text-blue-800">{formatMaritimeAmount(totals.total)} Ar</span></p>
                    )}
                  </div>
                  {declaration.products.length === 0 ? (
                    <p className="text-sm text-slate-700">Aucun produit enregistré.</p>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-slate-200">
                      <table className="w-full min-w-[560px] text-left text-sm">
                        <thead>
                          <tr>
                            <th className="px-3 py-2.5">Produit</th>
                            <th className="px-3 py-2.5 text-right">Quantité</th>
                            <th className="px-3 py-2.5 text-right">Prix unitaire</th>
                            <th className="px-3 py-2.5 text-right">Montant</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {declaration.products.map((product, index) => (
                            <tr key={product.id}>
                              <td className="px-3 py-2.5 font-medium text-slate-900">{product.productType}</td>
                              <td className="px-3 py-2.5 text-right tabular-nums">{formatMaritimeAmount(product.quantity.toString())} kg</td>
                              <td className="px-3 py-2.5 text-right tabular-nums">{formatMaritimeAmount(product.unitPrice.toString())} Ar/kg</td>
                              <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{formatMaritimeAmount(totals.lineTotals[index] ?? "0")} Ar</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Pager
        basePath={basePath}
        page={page}
        pageCount={totalPages}
        total={total}
        totalLabel="bateaux"
        ariaLabel="Pagination des statistiques maritimes"
      />
    </div>
  );
}
