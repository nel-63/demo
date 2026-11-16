"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { CircleAlert, Eye, EyeOff, LoaderCircle, LockKeyhole, UserRound } from "lucide-react";
import { dashboardPathForRole } from "@/lib/role-routes";

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await response.json();
      if (!response.ok) { setError(data.message ?? "Connexion impossible."); return; }
      router.replace(dashboardPathForRole(data.user?.role ?? ""));
      router.refresh();
    } catch {
      setError("Impossible de contacter le serveur.");
    } finally {
      setLoading(false);
    }
  }

  const fieldClass =
    "w-full rounded-xl border border-slate-300 bg-white py-3 pl-11 text-slate-900 shadow-sm transition placeholder:text-slate-500";

  return (
    <main className="grid min-h-screen lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* Panneau de marque : l'emblème est l'élément mémorable de l'écran */}
      <aside className="relative hidden overflow-hidden bg-blue-950 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <Image
          src="/Baobab Landscape Emblem.png"
          alt=""
          width={408}
          height={408}
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-24 size-[34rem] opacity-[0.07] brightness-0 invert"
        />
        <div className="relative flex items-center gap-4">
          <span className="flex size-16 items-center justify-center rounded-full bg-white shadow-lg">
            <Image src="/Baobab Landscape Emblem.png" alt="Logo Région Menabe" width={408} height={408} className="size-12" priority />
          </span>
          <span className="text-lg font-semibold text-white">Région Menabe</span>
        </div>
        <div className="relative max-w-md">
          <h2 className="text-4xl font-bold leading-tight tracking-tight text-white">
            Suivez chaque passage, du lieu au paiement.
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-blue-100">
            Passages terrestres et maritimes, tonnage et recettes : tout est au même endroit, à jour.
          </p>
        </div>
        <p className="relative text-sm text-blue-200">Gestion des opérations</p>
      </aside>

      <section className="flex items-center justify-center bg-slate-50 px-4 py-10 sm:px-10">
        <div className="page-enter w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <Image src="/Baobab Landscape Emblem.png" alt="Logo Région Menabe" width={408} height={408} className="size-16" priority />
            <span className="font-semibold leading-tight text-slate-900">
              Région Menabe
              <span className="block text-sm font-normal text-slate-700">Gestion des opérations</span>
            </span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Bon retour</h1>
          <p className="mt-2 text-slate-700">Connectez-vous pour accéder à votre espace.</p>

          <form method="post" onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div>
              <label htmlFor="identifier" className="mb-1.5 block text-sm font-medium text-slate-800">
                Identifiant, email ou téléphone
              </label>
              <div className="relative">
                <UserRound className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-slate-600" aria-hidden="true" />
                <input id="identifier" name="identifier" type="text" autoComplete="username" required value={identifier}
                  onChange={(event) => setIdentifier(event.target.value)} className={`${fieldClass} pr-3.5`} />
              </div>
            </div>
            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-800">Mot de passe</label>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-slate-600" aria-hidden="true" />
                <input id="password" name="password" type={showPassword ? "text" : "password"}
                  autoComplete="current-password" required value={password}
                  onChange={(event) => setPassword(event.target.value)} className={`${fieldClass} pr-12`} />
                <button type="button" onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  aria-pressed={showPassword}
                  className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-slate-700 hover:text-slate-900">
                  {showPassword ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
                </button>
              </div>
            </div>
            {error && (
              <p role="alert" className="page-enter flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><span>{error}</span>
              </p>
            )}
            <button type="submit" disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 font-semibold text-white shadow-sm transition hover:bg-blue-800 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-70">
              {loading && <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />}
              {loading ? "Connexion en cours" : "Se connecter"}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
