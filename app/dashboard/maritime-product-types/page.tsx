"use client";

import { useCallback, useEffect, useState } from "react";
import { LoaderCircle, Package, Plus, Search } from "lucide-react";
import { Alert, Field, PageHeader, Section, StatusBadge, inputClass, withIcon, withSuffix } from "../ui";

type MaritimeProductType = {
  id: string;
  name: string;
  unitPrice: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export default function MaritimeProductTypesPage() {
  const [items, setItems] = useState<MaritimeProductType[]>([]);
  const [name, setName] = useState("");
  const [unitPrice, setUnitPrice] = useState("0");
  const [isActive, setIsActive] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const loadProducts = useCallback(async (query: string) => {
    const response = await fetch(`/api/maritime-product-types?q=${encodeURIComponent(query)}`);
    const result = await response.json().catch(() => ({ maritimeProductTypes: [] }));
    return Array.isArray(result.maritimeProductTypes) ? result.maritimeProductTypes : [];
  }, []);

  useEffect(() => {
    let isMounted = true;

    const refreshProducts = async () => {
      const nextItems = await loadProducts(search);
      if (isMounted) {
        setItems(nextItems);
      }
    };

    void refreshProducts();

    return () => {
      isMounted = false;
    };
  }, [search, loadProducts]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const response = await fetch("/api/maritime-product-types", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, unitPrice, isActive }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(result.message ?? "Impossible d'enregistrer le produit.");
        return;
      }
      setName("");
      setUnitPrice("0");
      setIsActive(true);
      await loadProducts(search);
    } catch {
      setError("Impossible de contacter le serveur.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Produits maritimes"
        description="Types de produits proposés dans les déclarations maritimes, avec leur prix officiel."
      />

      <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <form onSubmit={submit} className="h-fit lg:sticky lg:top-6">
          <Section icon={Plus} title="Ajouter un produit" description="Il apparaîtra dans la liste des déclarations.">
            <Field label="Nom du produit">
              <input value={name} onChange={(event) => setName(event.target.value)} className={inputClass} required maxLength={150} placeholder="Ex. Crevettes" />
            </Field>
            <Field label="Prix officiel" suffix="MGA/kg">
              <input type="number" inputMode="decimal" min="0" step="0.01" value={unitPrice} onChange={(event) => setUnitPrice(event.target.value)} className={`${inputClass} ${withSuffix} pr-20`} required />
            </Field>
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <span>
                <span className="block text-sm font-medium text-slate-900">Produit actif</span>
                <span className="block text-xs text-slate-700">Un produit inactif n&apos;est plus proposé.</span>
              </span>
              <input type="checkbox" role="switch" checked={isActive} onChange={(event) => setIsActive(event.target.checked)} className="size-5 accent-blue-700" />
            </label>
            {error && <Alert tone="error">{error}</Alert>}
            <button type="submit" disabled={saving} className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 font-semibold text-white shadow-sm hover:bg-blue-800 disabled:opacity-60">
              {saving && <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />}
              {saving ? "Enregistrement..." : "Enregistrer le produit"}
            </button>
          </Section>
        </form>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5">
            <h2 className="text-lg font-semibold text-slate-900">
              Catalogue <span className="ml-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-sm font-semibold text-slate-700">{items.length}</span>
            </h2>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-600" aria-hidden="true" />
              <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher un produit" aria-label="Rechercher un produit" className={`${inputClass} ${withIcon} py-2 text-sm`} />
            </div>
          </div>
          {items.length === 0 ? (
            <p className="p-10 text-center text-slate-700">Aucun produit maritime trouvé.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {items.map((item) => (
                <li key={item.id} className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-blue-50/50">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                    <Package className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900">{item.name}</p>
                    <p className="text-sm tabular-nums text-slate-700">{Number(item.unitPrice).toLocaleString("fr-FR")} MGA/kg</p>
                  </div>
                  <StatusBadge tone={item.isActive ? "success" : "neutral"}>{item.isActive ? "Actif" : "Inactif"}</StatusBadge>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
