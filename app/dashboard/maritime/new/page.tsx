import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import DeclarationForm from "../declaration-form";
import { PageSkeleton } from "../../skeleton";
import { PageHeader } from "../../ui";

export default function NewMaritimeDeclarationPage() {
  return <Suspense fallback={<PageSkeleton cards={0} />}><NewMaritimeDeclaration /></Suspense>;
}
async function NewMaritimeDeclaration() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "USER_MAR") redirect("/dashboard");
  const profile = await prisma.maritimeUser.findUnique({
    where: { userId: user.id },
    select: { id: true, companyName: true, latitude: true, longitude: true, contactPhone: true, user: { select: { email: true, phoneNumber: true } } },
  });
  if (!profile) return <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8"><h1 className="text-2xl font-bold">Profil de société introuvable</h1><p className="mt-3 text-slate-700">Contactez l&apos;administrateur pour vérifier votre compte société.</p></section>;
  return <div className="mx-auto max-w-4xl">
    <PageHeader title="Nouveau passage maritime" description={`Déclaration de ${profile.companyName} : bateau, commandant, dates et chargement.`} />
    <DeclarationForm initial={{
      companyName: profile.companyName, contactEmail: profile.user.email ?? "",
      contactPhone: profile.user.phoneNumber ?? profile.contactPhone ?? "", boatName: "",
      boatRegistration: "", boatCapacity: "", captainName: "", captainPhone: "", captainEmail: "",
      originDepartureDate: "", arrivalDate: "", departureDate: "",
      latitude: profile.latitude?.toString() ?? "", longitude: profile.longitude?.toString() ?? "", products: [],
    }} />
  </div>;
}
