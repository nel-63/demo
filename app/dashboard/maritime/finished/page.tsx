import Link from "next/link";
import { redirect } from "next/navigation";
import { CircleCheck, Plus } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";

export default async function MaritimeFormFinishedPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "USER_MAR") redirect("/dashboard");
  return (
    <section className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
        <CircleCheck className="size-7" aria-hidden="true" />
      </span>
      <h1 className="mt-4 text-2xl font-bold text-slate-900">Déclaration enregistrée</h1>
      <p className="mt-2 text-slate-700">Un nouveau formulaire vous attend pour un autre passage.</p>
      <Link href="/dashboard/maritime/new" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white shadow-sm hover:bg-blue-800">
        <Plus className="size-5" aria-hidden="true" />
        Enregistrer un autre passage
      </Link>
    </section>
  );
}
