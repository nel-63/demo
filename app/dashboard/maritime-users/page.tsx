import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { MARITIME_USERS_PAGE_SIZE, resolvePage } from "@/lib/pagination";
import MaritimeUserForm from "./maritime-user-form";
import Pager from "../pager";
import { readParam, type SearchParams } from "../search-params";
import { ArrowLeft, Pencil, UserPlus } from "lucide-react";
import { PageSkeleton } from "../skeleton";
import ListFilters from "../list-filters";
import { PageHeader, Section, StatusBadge, initials } from "../ui";

export default function MaritimeUsersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense fallback={<PageSkeleton cards={0} />}>
      <MaritimeUsersContent searchParams={searchParams} />
    </Suspense>
  );
}

async function MaritimeUsersContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/dashboard");

  const params = await searchParams;
  const q = readParam(params, "q");
  const where = q
    ? {
        OR: [
          { user: { firstName: { contains: q, mode: "insensitive" as const } } },
          { user: { lastName: { contains: q, mode: "insensitive" as const } } },
          { user: { email: { contains: q, mode: "insensitive" as const } } },
          { loginId: { contains: q, mode: "insensitive" as const } },
          { user: { phoneNumber: { contains: q, mode: "insensitive" as const } } },
          ...(q.toLocaleLowerCase("fr-FR") === "actif"
            ? [{ user: { isActive: true } }]
            : q.toLocaleLowerCase("fr-FR") === "inactif"
              ? [{ user: { isActive: false } }]
              : []),
        ],
      }
    : undefined;
  const total = await prisma.maritimeUser.count({ where });
  const { page, totalPages } = resolvePage(readParam(params, "page", 12), total, MARITIME_USERS_PAGE_SIZE);
  const maritimeUsers = await prisma.maritimeUser.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * MARITIME_USERS_PAGE_SIZE,
    take: MARITIME_USERS_PAGE_SIZE,
    select: {
      id: true,
      companyName: true,
      loginId: true,
      _count: { select: { declarations: true } },
      user: {
        select: {
          firstName: true,
          lastName: true,
          email: true,
          phoneNumber: true,
          isActive: true,
        },
      },
    },
  });
  const basePath = q ? `/dashboard/maritime-users?q=${encodeURIComponent(q)}` : "/dashboard/maritime-users";

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Utilisateurs maritimes"
        description="Comptes autorisés à enregistrer des déclarations maritimes."
        back={<Link href="/dashboard" className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:underline"><ArrowLeft className="size-4" aria-hidden="true" />Tableau de bord</Link>}
      />

      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
        <div className="h-fit lg:sticky lg:top-6">
          <Section icon={UserPlus} title="Nouveau compte" description="Créez l'accès d'une société maritime.">
            <MaritimeUserForm />
          </Section>
        </div>

        <section className="min-w-0">
          <ListFilters action="/dashboard/maritime-users" q={q} placeholder="Société, identifiant, email ou téléphone" filters={[]} />

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <h2 className="border-b border-slate-200 px-5 py-4 text-lg font-semibold text-slate-900">
              Comptes enregistrés <span className="ml-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-sm font-semibold text-slate-700">{total}</span>
            </h2>
            {maritimeUsers.length === 0 ? (
              <p className="p-10 text-center text-slate-700">{q ? "Aucun compte ne correspond à cette recherche." : "Aucun utilisateur maritime enregistré."}</p>
            ) : (
              <div className="table-scrollbar w-full min-w-0 overflow-x-auto">
                <table className="w-full min-w-max text-left text-sm">
                  <thead>
                    <tr>
                      <th className="px-5 py-3">Société</th>
                      <th className="px-3 py-3">Identifiant / email</th>
                      <th className="px-3 py-3 text-right">Déclarations</th>
                      <th className="px-3 py-3">Statut</th>
                      <th className="px-5 py-3"><span className="sr-only">Gestion</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {maritimeUsers.map((item) => (
                      <tr key={item.id} className="align-middle">
                        <td className="px-5 py-3.5">
                          <Link href={`/dashboard/maritime-users/${item.id}`} className="flex items-center gap-3">
                            <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-800">{initials(item.companyName)}</span>
                            <span>
                              <span className="block font-semibold text-slate-900 hover:underline">{item.companyName}</span>
                              {item.user.phoneNumber && <span className="block text-xs text-slate-700">{item.user.phoneNumber}</span>}
                            </span>
                          </Link>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 text-slate-800">{item.user.email ?? item.loginId}</td>
                        <td className="px-3 py-3.5 text-right tabular-nums">{item._count.declarations}</td>
                        <td className="px-3 py-3.5"><StatusBadge tone={item.user.isActive ? "success" : "neutral"}>{item.user.isActive ? "Actif" : "Inactif"}</StatusBadge></td>
                        <td className="px-5 py-3.5 text-right">
                          <Link href={`/dashboard/maritime-users/${item.id}`} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-50">
                            <Pencil className="size-3.5" aria-hidden="true" />Modifier
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <Pager
            basePath={basePath}
            page={page}
            pageCount={totalPages}
            total={total}
            totalLabel="utilisateurs maritimes"
            ariaLabel="Pagination des utilisateurs maritimes"
          />
        </section>
      </div>
    </div>
  );
}
