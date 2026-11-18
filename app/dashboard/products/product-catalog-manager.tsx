"use client";

import { useCallback, useEffect, useState } from "react";
import { LoaderCircle, Package, Plus, Search } from "lucide-react";
import { PRODUCT_TYPES } from "@/lib/product-types";
import { Alert, Field, PageHeader, Section, StatusBadge, inputClass, withIcon, withSuffix } from "../ui";

type CatalogProduct = {
  id: string;
  name: string;
  type: string;
  unitPrice: string;
  isActive: boolean;
};

export default function ProductCatalogManager() {
  const [items, setItems] = useState<CatalogProduct[]>([]);
  const [name, setName] = useState("");
  const [type, setType] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");

  const loadProducts = useCallback(async (query: string, typeValue: string) => {
    const params = new URLSearchParams({ q: query });
    if (typeValue) params.set("type", typeValue);
    const response = await fetch(`/api/product-catalog?${params.toString()}`);
    const result = await response.json().catch(() => ({ products: [] }));
    return Array.isArray(result.products) ? (result.products as CatalogProduct[]) : [];
  }, []);

  useEffect(() => {
    let isMounted = true;
    void loadProducts(search, typeFilter).then((next) => {
      if (isMounted) setItems(next);
    });
    return () => {
      isMounted = false;
    };
  }, [search, typeFilter, loadProducts]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const response = await fetch("/api/product-catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, type, unitPrice, isActive }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(result.message ?? "Impossible d'enregistrer le produit.");
        return;
      }
      setName("");
      setType("");
      setUnitPrice("");
      setIsActive(true);
      setItems(await loadProducts(search, typeFilter));
    } catch {
      setError("Impossible de contacter le serveur.");
    } finally {
      setSaving(false);
    }
  }

  async function toggle(item: CatalogProduct) {
    setError("");
    setBusyId(item.id);
    try {
      const response = await fetch(`/api/product-catalog/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(result.message ?? "Impossible de modifier le produit.");
        return;
      }
      setItems(await loadProducts(search, typeFilter));
    } catch {
      setError("Impossible de contacter le serveur.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Produits terrestres"
        description="Produits définis à l'avance : les régisseurs les choisissent lors de l'enregistrement d'un passage."
      />

      <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <form onSubmit={submit} className="h-fit lg:sticky lg:top-6">
          <Section icon={Plus} title="Ajouter un produit" description="Choisissez son type dès la création.">
            <Field label="Nom du produit">
              <input value={name} onChange={(event) => setName(event.target.value)} className={inputClass} required maxLength={150} placeholder="Ex. Riz blanc" />
            </Field>
            <Field label="Type de produit">
              <select value={type} onChange={(event) => setType(event.target.value)} className={inputClass} required>
                <option value="" disabled>Choisir un type</option>
                {PRODUCT_TYPES.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </Field>
            <Field label="Prix officiel" suffix="MGA/kg">
              <input type="number" inputMode="decimal" min="0" step="0.01" value={unitPrice} onChange={(event) => setUnitPrice(event.target.value)} className={`${inputClass} ${withSuffix} pr-20`} required placeholder="0" />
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
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} aria-label="Filtrer par type" className={`${inputClass} w-auto py-2 text-sm`}>
                <option value="">Tous les types</option>
                {PRODUCT_TYPES.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-600" aria-hidden="true" />
                <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher un produit" aria-label="Rechercher un produit" className={`${inputClass} ${withIcon} py-2 text-sm`} />
              </div>
            </div>
          </div>
          {items.length === 0 ? (
            <p className="p-10 text-center text-slate-700">Aucun produit trouvé.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {items.map((item) => (
                <li key={item.id} className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-blue-50/50">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                    <Package className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900">{item.name}</p>
                    <p className="text-sm text-slate-700">{item.type} · <span className="tabular-nums">{Number(item.unitPrice).toLocaleString("fr-FR")} MGA/kg</span></p>
                  </div>
                  <StatusBadge tone={item.isActive ? "success" : "neutral"}>{item.isActive ? "Actif" : "Inactif"}</StatusBadge>
                  <button
                    type="button"
                    onClick={() => toggle(item)}
                    disabled={busyId === item.id}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    {item.isActive ? "Désactiver" : "Activer"}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
