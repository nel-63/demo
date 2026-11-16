import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import AccountActions from "../../account-actions";
import MaritimeUserEditForm from "../maritime-user-edit-form";
import { ArrowLeft, Building2, ShieldCheck } from "lucide-react";
import { PageSkeleton } from "../../skeleton";
import { PageHeader, Section, StatusBadge } from "../../ui";

export default function MaritimeUserPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton cards={0} />}>
      <MaritimeUserContent params={params} />
    </Suspense>
  );
}

async function MaritimeUserContent({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/dashboard");

  const { id } = await params;
  const maritimeUser = await prisma.maritimeUser.findUnique({
    where: { id },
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
  if (!maritimeUser) notFound();

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader
        title={maritimeUser.companyName}
        description={`${maritimeUser.user.email ?? maritimeUser.loginId} · ${maritimeUser._count.declarations} déclaration${maritimeUser._count.declarations > 1 ? "s" : ""}`}
        back={<Link href="/dashboard/maritime-users" className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:underline"><ArrowLeft className="size-4" aria-hidden="true" />Utilisateurs maritimes</Link>}
      >
        <StatusBadge tone={maritimeUser.user.isActive ? "success" : "neutral"}>{maritimeUser.user.isActive ? "Actif" : "Inactif"}</StatusBadge>
      </PageHeader>

      <Section icon={Building2} title="Informations de la société">
        <MaritimeUserEditForm
          maritimeUserId={maritimeUser.id}
          initialValues={{
            companyName: maritimeUser.companyName,
            loginId: maritimeUser.loginId,
          }}
        />
      </Section>

      <Section icon={ShieldCheck} title="Accès au compte" description="Désactiver, réinitialiser ou supprimer le compte.">
        <AccountActions
          endpoint={`/api/maritime-users/${maritimeUser.id}`}
          name={maritimeUser.companyName}
          isActive={maritimeUser.user.isActive}
          deletion={{
            redirectTo: "/dashboard/maritime-users",
            blocked: maritimeUser._count.declarations > 0,
            blockedMessage: "Ce compte a des déclarations : il ne peut pas être supprimé. Désactivez-le à la place.",
          }}
        />
      </Section>
    </div>
  );
}
