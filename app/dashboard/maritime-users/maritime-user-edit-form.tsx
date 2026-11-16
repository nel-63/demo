"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Building2, LoaderCircle, UserRound } from "lucide-react";
import { Alert, Field, inputClass, withIcon } from "../ui";

type Values = { companyName: string; loginId: string };

export default function MaritimeUserEditForm({
  maritimeUserId,
  initialValues,
}: {
  maritimeUserId: string;
  initialValues: Values;
}) {
  const router = useRouter();
  const [values, setValues] = useState(initialValues);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      const response = await fetch(`/api/maritime-users/${maritimeUserId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.message ?? "Modification impossible.");
        return;
      }

      setMessage("Les informations de la société ont été modifiées.");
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
        <input
          required
          maxLength={200}
          value={values.companyName}
          onChange={(event) => setValues((current) => ({ ...current, companyName: event.target.value }))}
          className={`${inputClass} ${withIcon}`}
        />
      </Field>

      <Field label="Identifiant de connexion" icon={UserRound}>
        <input
          required
          maxLength={80}
          value={values.loginId}
          onChange={(event) => setValues((current) => ({ ...current, loginId: event.target.value }))}
          className={`${inputClass} ${withIcon}`}
        />
      </Field>

      {error && <Alert tone="error">{error}</Alert>}
      {message && <Alert tone="success">{message}</Alert>}

      <button
        type="submit"
        disabled={loading}
        className="flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white shadow-sm hover:bg-blue-800 disabled:opacity-60"
      >
        {loading && <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />}
        {loading ? "Enregistrement..." : "Enregistrer les modifications"}
      </button>
    </form>
  );
}
