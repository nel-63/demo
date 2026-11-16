"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Building2, Eye, EyeOff, KeyRound, LoaderCircle, UserRound } from "lucide-react";
import { Alert, Field, inputClass, withIcon } from "../ui";

export default function MaritimeUserForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());

    try {
      const response = await fetch("/api/maritime-users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.message ?? "Création impossible.");
        return;
      }

      form.reset();
      setSuccess("Le compte de la société maritime a été créé.");
      router.refresh();
    } catch {
      setError("Impossible de contacter le serveur.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Field label="Nom de la société maritime" icon={Building2}>
        <input name="companyName" required maxLength={200} autoComplete="organization" className={`${inputClass} ${withIcon}`} />
      </Field>

      <Field label="Identifiant de connexion" icon={UserRound} hint="L'email et le téléphone personnels seront renseignés à la première connexion.">
        <input name="loginId" required maxLength={80} autoComplete="off" className={`${inputClass} ${withIcon}`} />
      </Field>

      <Field label="Mot de passe initial" icon={KeyRound} hint="Au moins 12 caractères.">
        <input
          name="password"
          type={showPassword ? "text" : "password"}
          required
          minLength={12}
          maxLength={200}
          autoComplete="new-password"
          className={`${inputClass} ${withIcon} pr-12`}
        />
        <button
          type="button"
          onClick={() => setShowPassword((value) => !value)}
          aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          aria-pressed={showPassword}
          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-slate-700 hover:text-slate-900"
        >
          {showPassword ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
        </button>
      </Field>

      {error && <Alert tone="error">{error}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}

      <button
        type="submit"
        disabled={loading}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 font-semibold text-white shadow-sm hover:bg-blue-800 disabled:opacity-60"
      >
        {loading && <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />}
        {loading ? "Création..." : "Créer le compte"}
      </button>
    </form>
  );
}
