import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { Plus } from "lucide-react";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { formatMGA } from "@/lib/audit";
import LocationStats from "./location-stats";
import { StatCard } from "./stat-card";
import { PageSkeleton } from "./skeleton";

const dateFormatter = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "short",
  timeZone: "Indian/Antananarivo",
});

const todayFormatter = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long", day: "numeric", month: "long", timeZone: "Indian/Antananarivo",
});

function greeting() {
  const hour = Number(new Intl.DateTimeFormat("fr-FR", { hour: "numeric", hourCycle: "h23", timeZone: "Indian/Antananarivo" }).format(new Date()));
  return hour < 5 || hour >= 18 ? "Bonsoir" : "Bonjour";
}

// Bandeau d'accueil : salutation, date du jour et action principale.
function Hero({ title, subtitle, firstName, children }: { title: string; subtitle: string; firstName: string; children?: React.ReactNode }) {
  const today = todayFormatter.format(new Date());
  return (
    <header className="relative mb-6 overflow-hidden rounded-3xl bg-blue-900 px-6 py-7 text-white shadow-sm md:px-8 md:py-9">
      <Image src="/Baobab Landscape Emblem.png" alt="" width={408} height={408} aria-hidden="true"
        className="pointer-events-none absolute -right-8 -top-10 size-64 opacity-[0.08] brightness-0 invert" />
      <div className="relative flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <p className="text-sm capitalize text-blue-100">{today}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">{greeting()}, {firstName}</h1>
          <p className="mt-2 max-w-xl text-blue-100">{title} — {subtitle}</p>
        </div>
        {children}
      </div>
    </header>
  );
}

const tonnageText = (value: unknown) => `${Number(value ?? 0).toLocaleString("fr-FR")} t`;

export default function DashboardPage() {
  return (
    <div>
      <Suspense fallback={<PageSkeleton />}>
        <DashboardContent />
      </Suspense>
    </div>
  );
}

async function DashboardContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  if (user.role === "ADMIN") {
    return <AdminDashboard firstName={user.firstName} lastName={user.lastName} />;
  }
  if (user.role === "SUPERVISOR") {
    return <SupervisorDashboard userId={user.id} firstName={user.firstName} lastName={user.lastName} />;
  }
  if (user.role === "USER_MAR") redirect("/dashboard/maritime");

  return (
    <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <h1 className="text-2xl font-bold">Accès non autorisé</h1>
      <p className="mt-3 text-slate-700">Contactez l&apos;administrateur pour obtenir les droits nécessaires.</p>
    </section>
  );
}

async function AdminDashboard({ firstName }: { firstName: string; lastName: string }) {
  const [supervisors, locations, passages, tonnage, payments] = await Promise.all([
    prisma.supervisor.count({ where: { assignedLocation: { is: { deletedAt: null } } } }),
    prisma.location.count({ where: { deletedAt: null } }),
    prisma.passage.count({ where: { deletedAt: null, assignedLocation: { is: { deletedAt: null } } } }),
    prisma.product.aggregate({ where: { deletedAt: null, passage: { is: { deletedAt: null, assignedLocation: { is: { deletedAt: null } } } } }, _sum: { tonnage: true } }),
    prisma.payment.aggregate({ where: { deletedAt: null, passage: { is: { deletedAt: null, assignedLocation: { is: { deletedAt: null } } } } }, _sum: { amountDue: true } }),
  ]);

  return (
    <div className="mx-auto max-w-7xl">
      <Hero firstName={firstName} title="Administration" subtitle="Vue d’ensemble de tous les lieux." />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Lieux" value={locations} description="Lieux de passage enregistrés" kind="locations" />
        <StatCard label="Régisseurs" value={supervisors} description="Chacun travaille sur un lieu" kind="supervisors" />
        <StatCard label="Passages" value={passages} description="Produits passés, tous lieux confondus" kind="passages" />
        <StatCard label="Tonnage cumulé" value={tonnageText(tonnage._sum.tonnage)} description="Total des produits passés" kind="tonnage" />
        <StatCard label="Montant payé" value={formatMGA(payments._sum.amountDue)} description="Total des paiements" kind="paid" />
      </div>

      <LocationStats />
    </div>
  );
}

async function SupervisorDashboard({
  userId,
  firstName,
}: {
  userId: string;
  firstName: string;
  lastName: string;
}) {
  const profile = await prisma.supervisor.findUnique({
    where: { userId },
    select: { locationId: true, assignedLocation: { select: { name: true, deletedAt: true } } },
  });

  if (!profile?.locationId || profile.assignedLocation?.deletedAt) {
    return (
      <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold">Aucun lieu affecté</h1>
        <p className="mt-3 text-slate-700">Votre ancien lieu n&apos;est plus actif. Contactez l&apos;administrateur pour être affecté à un lieu disponible.</p>
      </section>
    );
  }

  const locationId = profile.locationId;

  const [passages, tonnage, payments, recent] = await Promise.all([
    prisma.passage.count({ where: { locationId, deletedAt: null } }),
    prisma.product.aggregate({
      where: { deletedAt: null, passage: { is: { locationId, deletedAt: null } } },
      _sum: { tonnage: true },
    }),
    prisma.payment.aggregate({
      where: { deletedAt: null, passage: { is: { locationId, deletedAt: null } } },
      _sum: { amountDue: true },
    }),
    prisma.passage.findMany({
      where: { locationId, deletedAt: null },
      take: 8,
      orderBy: { assignedAt: "desc" },
      select: {
        id: true,
        assignedAt: true,
        origin: true,
        destination: true,
        product: { select: { name: true, tonnage: true } },
        payment: { select: { amountDue: true } },
      },
    }),
  ]);

  return (
    <div className="mx-auto max-w-7xl">
      <Hero firstName={firstName} title={profile.assignedLocation?.name ?? "Lieu non renseigné"} subtitle="Les chiffres incluent tous les régisseurs de ce lieu.">
        <Link href="/dashboard/passages" className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 font-semibold text-blue-800 shadow-sm transition hover:bg-blue-50">
          <Plus className="size-5" aria-hidden="true" />
          Enregistrer un passage
        </Link>
      </Hero>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Passages du lieu" value={passages} description="Produits passés par ce lieu" kind="passages" />
        <StatCard label="Tonnage cumulé" value={tonnageText(tonnage._sum.tonnage)} description="Total des produits passés" kind="tonnage" />
        <StatCard label="Montant payé" value={formatMGA(payments._sum.amountDue)} description="Total des paiements pour le lieu" kind="paid" />
      </div>

      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold text-slate-900">Passages récents</h2>
          <Link href="/dashboard/passages" className="text-sm font-medium text-blue-700 hover:underline">
            Voir tout l&apos;historique
          </Link>
        </div>

        {recent.length === 0 ? (
          <p className="text-slate-700">Aucun passage enregistré pour le moment.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-slate-700">
                <tr>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3">Produit</th>
                  <th className="px-3 py-3 text-right">Tonnage</th>
                  <th className="px-3 py-3">Trajet</th>
                  <th className="px-3 py-3 text-right">Montant payé</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {recent.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3 py-4">{dateFormatter.format(item.assignedAt)}</td>
                    <td className="px-3 py-4"><span className="inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">{item.product.name}</span></td>
                    <td className="px-3 py-4 text-right">{tonnageText(item.product.tonnage)}</td>
                    <td className="px-3 py-4">
                      {item.origin} <span aria-hidden="true">→</span>
                      <span className="sr-only"> vers </span> {item.destination}
                    </td>
                    <td className="px-3 py-4 text-right">{item.payment ? formatMGA(item.payment.amountDue) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
