"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Search, X } from "lucide-react";

type Option = { value: string; label: string };

type Filter = {
  name: string;
  label: string;
  value: string;
  options: Option[];
};

// Recherche et filtres en direct : la liste se met à jour pendant la saisie,
// sans bouton à cliquer. Le formulaire reste un vrai formulaire GET (il fonctionne sans JavaScript).
export default function ListFilters({
  action,
  q,
  placeholder,
  filters,
}: {
  action: string;
  q: string;
  placeholder: string;
  filters: Filter[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(q);
  const [selected, setSelected] = useState<Record<string, string>>(
    () => Object.fromEntries(filters.map((filter) => [filter.name, filter.value])),
  );
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastSent = useRef("");

  const signature = (text: string, values: Record<string, string>) =>
    JSON.stringify([text, filters.map((filter) => values[filter.name] ?? "")]);
  const propsSignature = signature(q, Object.fromEntries(filters.map((filter) => [filter.name, filter.value])));

  // Retour arrière du navigateur ou lien « Réinitialiser » : les champs reprennent l'adresse.
  useEffect(() => {
    if (propsSignature === lastSent.current) return;
    lastSent.current = propsSignature;
    setQuery(q);
    setSelected(Object.fromEntries(filters.map((filter) => [filter.name, filter.value])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propsSignature]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const active = query !== "" || filters.some((filter) => (selected[filter.name] ?? "") !== "");

  function send(text: string, values: Record<string, string>) {
    clearTimeout(timer.current);
    lastSent.current = signature(text, values);
    const params = new URLSearchParams();
    const trimmed = text.trim();
    if (trimmed) params.set("q", trimmed);
    for (const filter of filters) {
      const value = values[filter.name];
      if (value) params.set(filter.name, value);
    }
    const queryString = params.toString();
    startTransition(() => router.replace(queryString ? `${action}?${queryString}` : action));
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    send(query, selected);
  }

  function reset() {
    const empty = Object.fromEntries(filters.map((filter) => [filter.name, ""]));
    setQuery("");
    setSelected(empty);
    send("", empty);
  }

  const fieldClass = "rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm shadow-sm";

  return (
    <form
      action={action}
      method="get"
      onSubmit={onSubmit}
      role="search"
      aria-busy={pending}
      className="mb-5 flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="min-w-[220px] flex-1">
        <label htmlFor="q" className="mb-1 block text-xs font-medium text-slate-700">Recherche</label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-600" aria-hidden="true" />
          <input
            id="q"
            name="q"
            type="search"
            value={query}
            maxLength={100}
            placeholder={placeholder}
            onChange={(event) => {
              const next = event.target.value;
              setQuery(next);
              clearTimeout(timer.current);
              timer.current = setTimeout(() => send(next, selected), 350);
            }}
            className={`${fieldClass} w-full pl-9 pr-9`}
          />
          <span className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-slate-600">
            {pending && <LoaderCircle className="size-4 animate-spin" role="status" aria-label="Mise à jour de la liste" />}
          </span>
        </div>
      </div>

      {filters.map((filter) => (
        <div key={filter.name}>
          <label htmlFor={filter.name} className="mb-1 block text-xs font-medium text-slate-700">{filter.label}</label>
          <select
            id={filter.name}
            name={filter.name}
            value={selected[filter.name] ?? ""}
            onChange={(event) => {
              const next = { ...selected, [filter.name]: event.target.value };
              setSelected(next);
              send(query, next);
            }}
            className={fieldClass}
          >
            <option value="">Tous</option>
            {filter.options.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
      ))}

      {/* Utile sans JavaScript ; avec, la liste se met déjà à jour toute seule. */}
      <noscript>
        <button type="submit" className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white">Filtrer</button>
      </noscript>
      {active && (
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
        >
          <X className="size-4" aria-hidden="true" />
          Réinitialiser
        </button>
      )}
    </form>
  );
}
