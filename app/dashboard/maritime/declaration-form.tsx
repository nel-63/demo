"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Anchor, Building2, CalendarDays, CircleCheck, Compass, Mail, Package, Phone, Plus, Scale,
  Ship, Trash2, UserRound,
} from "lucide-react";
import { Alert, Field, Section, inputClass, withIcon, withSuffix } from "../ui";
import { calculateMaritimeTotals, formatMaritimeAmount, type MaritimeProductInput } from "@/lib/maritime-declarations";

type CatalogItem = { id: string; name: string; unitPrice: string; isActive?: boolean };
type Values = {
  companyName: string; contactEmail: string; contactPhone: string;
  boatName: string; boatRegistration: string; boatCapacity: string;
  captainName: string; captainPhone: string; captainEmail: string;
  originDepartureDate: string; arrivalDate: string; departureDate: string;
  latitude: string; longitude: string; products: MaritimeProductInput[];
};
type ProductLine = MaritimeProductInput & { key: string };
const STORED = "__stored__";
const INPUT = inputClass;
const READONLY_TILE = "flex min-h-[2.75rem] items-center justify-end rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-right font-semibold tabular-nums text-slate-900";
const EMPTY: Values = {
  companyName: "", contactEmail: "", contactPhone: "", boatName: "", boatRegistration: "",
  boatCapacity: "", captainName: "", captainPhone: "", captainEmail: "",
  originDepartureDate: "", arrivalDate: "", departureDate: "", latitude: "", longitude: "", products: [],
};

export default function DeclarationForm({ initial, declarationId }: { initial?: Values; declarationId?: string }) {
  const router = useRouter();
  const [info, setInfo] = useState<Omit<Values, "products">>(() => {
    const value = { ...(initial ?? EMPTY) };
    delete (value as Partial<Values>).products;
    return value;
  });
  const [lines, setLines] = useState<ProductLine[]>(() =>
    (initial?.products ?? []).map((line, index) => ({ ...line, key: "saved-" + index })),
  );
  const keyCounter = useRef(0);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [catalogError, setCatalogError] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [savedId, setSavedId] = useState(declarationId ?? "");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/maritime-product-types");
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (!cancelled) setCatalogError(result.message ?? "Impossible de charger la liste des produits.");
          return;
        }
        const items = Array.isArray(result.maritimeProductTypes) ? result.maritimeProductTypes : [];
        if (!cancelled) setCatalog(items.filter((item: CatalogItem) => item.isActive !== false));
      } catch {
        if (!cancelled) setCatalogError("Impossible de contacter le serveur pour charger les produits.");
      }
    }
    void load();
    return () => { cancelled = true; };
  }, []);

  const itemOf = (line: ProductLine) => line.productId ? catalog.find((item) => item.id === line.productId) : undefined;
  const priceOf = (line: ProductLine) => itemOf(line)?.unitPrice ?? line.unitPrice ?? "0";
  const { total } = calculateMaritimeTotals(lines.map((line) => ({
    quantity: line.quantity || "0", unitPrice: priceOf(line),
  })));

  function setField<K extends keyof Omit<Values, "products">>(key: K, value: Omit<Values, "products">[K]) {
    setInfo((current) => ({ ...current, [key]: value }));
  }
  function addLine() {
    keyCounter.current += 1;
    setLines((current) => [...current, {
      key: "new-" + keyCounter.current, productId: "", productType: "", quantity: "", unitPrice: "",
    }]);
  }
  function removeLine(key: string) {
    setLines((current) => current.filter((line) => line.key !== key));
  }
  function selectProduct(key: string, id: string) {
    if (id === STORED) return;
    const item = catalog.find((entry) => entry.id === id);
    setLines((current) => current.map((line) => line.key === key
      ? { ...line, productId: id, productType: item?.name ?? "", unitPrice: item?.unitPrice ?? "" }
      : line));
  }
  function setQuantity(key: string, quantity: string) {
    setLines((current) => current.map((line) => line.key === key ? { ...line, quantity } : line));
  }
  function validate() {
    if (!info.captainPhone.trim() && !info.captainEmail.trim()) {
      return "Renseignez au moins un moyen de contact du commandant : téléphone ou email.";
    }
    if (info.originDepartureDate > info.arrivalDate ||
      (info.departureDate && info.arrivalDate > info.departureDate)) {
      return "Les dates doivent respecter l'ordre : départ du port d'origine, arrivée ici, puis départ d'ici.";
    }
    if (Boolean(info.latitude.trim()) !== Boolean(info.longitude.trim())) {
      return "Renseignez la latitude et la longitude ensemble.";
    }
    const incomplete = lines.findIndex((line) => (!itemOf(line) && !line.productType) || !line.quantity);
    return incomplete < 0 ? null : "Complétez le type et la quantité du produit " + (incomplete + 1) + ".";
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!event.currentTarget.reportValidity()) return;
    const problem = validate();
    if (problem) { setError(problem); return; }
    if (info.departureDate && !window.confirm("Confirmer l'enregistrement de la date de départ du bateau ?")) return;

    setSaving(true);
    try {
      const payload = {
        ...info,
        products: lines.map((line) => {
          const item = itemOf(line);
          const existing = line.id ? { id: line.id } : {};
          return item
            ? { ...existing, productId: item.id, productType: item.name, unitPrice: item.unitPrice, quantity: line.quantity }
            : { ...existing, productType: line.productType ?? "", ...(line.unitPrice ? { unitPrice: line.unitPrice } : {}), quantity: line.quantity };
        }),
      };
      const targetId = savedId || declarationId;
      const response = await fetch(
        targetId ? "/api/maritime/declarations/" + targetId : "/api/maritime/declarations",
        { method: targetId ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) },
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) { setError(result.message ?? "Enregistrement impossible."); return; }
      const id = targetId ?? result.declaration?.id;
      if (typeof id !== "string") { setError("La référence de la déclaration est introuvable."); return; }
      setSavedId(id);
      setSaved(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError("Impossible de contacter le serveur.");
    } finally {
      setSaving(false);
    }
  }

  if (saved) return (
    <section role="status" className="page-enter overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-sm">
      <div className="flex items-start gap-4 bg-emerald-50 p-6">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
          <CircleCheck className="size-6" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-xl font-semibold text-emerald-900">Déclaration enregistrée</h2>
          <p className="mt-1 text-slate-800">Le bateau et ses produits sont enregistrés. Vous pouvez encore corriger la déclaration.</p>
        </div>
      </div>
      <dl className="grid gap-5 p-6 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div><dt className="text-slate-600">Société</dt><dd className="mt-0.5 font-semibold text-slate-900">{info.companyName}</dd></div>
        <div><dt className="text-slate-600">Bateau</dt><dd className="mt-0.5 font-semibold text-slate-900">{info.boatName}</dd></div>
        <div><dt className="text-slate-600">Immatriculation</dt><dd className="mt-0.5 font-semibold text-slate-900">{info.boatRegistration}</dd></div>
        <div><dt className="text-slate-600">Produits · total</dt><dd className="mt-0.5 font-semibold text-slate-900">{lines.length} · {formatMaritimeAmount(total)} Ar</dd></div>
      </dl>
      <div className="flex flex-col-reverse gap-3 border-t border-slate-200 p-6 sm:flex-row">
        <button type="button" onClick={() => router.replace("/dashboard/maritime/finished")}
          className="rounded-xl border border-slate-300 bg-white px-5 py-3 font-semibold text-slate-800 hover:bg-slate-50">Quitter</button>
        <button type="button" onClick={() => setSaved(false)}
          className="flex-1 rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800">Modifier la déclaration</button>
      </div>
    </section>
  );

  return (
    <form onSubmit={submit} className="space-y-5">
      <Section icon={Building2} title="Société et contact" description="La société est liée à votre compte. Indiquez comment vous joindre.">
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          <Building2 className="size-5 shrink-0 text-slate-600" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-xs text-slate-600">Société</p>
            <p className="truncate font-semibold text-slate-900">{info.companyName || "Société associée au compte"}</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email de contact" icon={Mail}><input className={`${INPUT} ${withIcon}`} type="email" required maxLength={254} autoComplete="email" placeholder="nom@societe.com" value={info.contactEmail} onChange={(e) => setField("contactEmail", e.target.value)} /></Field>
          <Field label="Téléphone de contact" icon={Phone}><input className={`${INPUT} ${withIcon}`} type="tel" required maxLength={40} autoComplete="tel" placeholder="034 00 000 00" value={info.contactPhone} onChange={(e) => setField("contactPhone", e.target.value)} /></Field>
        </div>
      </Section>

      <Section icon={Ship} title="Bateau" description="Nom, immatriculation et capacité de chargement.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nom du bateau" icon={Ship}><input className={`${INPUT} ${withIcon}`} required maxLength={150} value={info.boatName} onChange={(e) => setField("boatName", e.target.value)} /></Field>
          <Field label="Immatriculation" icon={Anchor}><input className={`${INPUT} ${withIcon}`} required maxLength={80} value={info.boatRegistration} onChange={(e) => setField("boatRegistration", e.target.value)} /></Field>
        </div>
        <Field label="Capacité du bateau" suffix="tonnes" icon={Scale} className="sm:max-w-xs"><input className={`${INPUT} ${withIcon} pr-20`} type="number" inputMode="decimal" min="0.001" max="999999999.999" step="0.001" required value={info.boatCapacity} onChange={(e) => setField("boatCapacity", e.target.value)} /></Field>
      </Section>

      <Section icon={UserRound} title="Commandant" description="Au moins un moyen de contact est nécessaire : téléphone ou email.">
        <Field label="Nom du commandant" icon={UserRound}><input className={`${INPUT} ${withIcon}`} required maxLength={150} autoComplete="off" value={info.captainName} onChange={(e) => setField("captainName", e.target.value)} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Téléphone" icon={Phone}><input className={`${INPUT} ${withIcon}`} type="tel" maxLength={40} value={info.captainPhone} onChange={(e) => setField("captainPhone", e.target.value)} /></Field>
          <Field label="Email" icon={Mail}><input className={`${INPUT} ${withIcon}`} type="email" maxLength={254} value={info.captainEmail} onChange={(e) => setField("captainEmail", e.target.value)} /></Field>
        </div>
      </Section>

      <Section icon={CalendarDays} title="Dates du passage" description="Dans l'ordre : départ du port d'origine, arrivée ici, puis départ d'ici.">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Départ du port d'origine"><input className={INPUT} type="date" required value={info.originDepartureDate} onChange={(e) => setField("originDepartureDate", e.target.value)} /></Field>
          <Field label="Arrivée ici"><input className={INPUT} type="date" required value={info.arrivalDate} onChange={(e) => setField("arrivalDate", e.target.value)} /></Field>
          <Field label="Départ d'ici" optional><input className={INPUT} type="date" value={info.departureDate} onChange={(e) => setField("departureDate", e.target.value)} /></Field>
        </div>
      </Section>

      <Section icon={Compass} title="Position du bateau" description="Facultatif. Renseignez la latitude et la longitude ensemble.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Latitude" suffix="°" optional><input className={`${INPUT} ${withSuffix}`} type="number" inputMode="decimal" min="-90" max="90" step="0.000001" placeholder="-20.285" value={info.latitude} onChange={(e) => setField("latitude", e.target.value)} /></Field>
          <Field label="Longitude" suffix="°" optional><input className={`${INPUT} ${withSuffix}`} type="number" inputMode="decimal" min="-180" max="180" step="0.000001" placeholder="44.285" value={info.longitude} onChange={(e) => setField("longitude", e.target.value)} /></Field>
        </div>
      </Section>

      <Section
        icon={Package}
        title="Produits transportés"
        description="Le prix officiel s'applique automatiquement. Les produits sont facultatifs."
        action={<button type="button" onClick={addLine} disabled={!catalog.length} className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-800 disabled:opacity-40"><Plus className="size-4" aria-hidden="true" />Ajouter un produit</button>}
      >
        {catalogError && <Alert tone="error">{catalogError}</Alert>}
        {!catalogError && !catalog.length && <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Aucun produit actif n&apos;est disponible. Vous pouvez enregistrer le passage sans produit.</p>}
        {lines.map((line, index) => {
          const item = itemOf(line);
          const storedOnly = !item && Boolean(line.productType);
          const selected = item ? item.id : storedOnly ? STORED : "";
          const unitPrice = priceOf(line);
          const lineTotal = calculateMaritimeTotals([{ quantity: line.quantity || "0", unitPrice }]).lineTotals[0];
          return <fieldset key={line.key} className="page-enter rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <legend className="px-1 text-sm font-semibold text-slate-800">Produit {index + 1}{item ? ` · ${item.name}` : ""}</legend>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.5fr_1fr_1fr_1fr_auto] xl:items-end">
              <Field label="Type de produit"><select className={INPUT} required value={selected} onChange={(e) => selectProduct(line.key, e.target.value)}><option value="">Sélectionner un produit</option>{storedOnly && <option value={STORED}>{line.productType}</option>}{catalog.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></Field>
              <Field label="Quantité" suffix="kg"><input className={`${INPUT} ${withSuffix}`} type="number" inputMode="decimal" min="0.001" step="0.001" required value={line.quantity} onChange={(e) => setQuantity(line.key, e.target.value)} /></Field>
              <div><span className="mb-1.5 block text-sm font-medium text-slate-800">Prix officiel (Ar/kg)</span><output className={READONLY_TILE}>{selected ? formatMaritimeAmount(unitPrice) : "—"}</output></div>
              <div><span className="mb-1.5 block text-sm font-medium text-slate-800">Montant (Ar)</span><output className={`${READONLY_TILE} text-blue-800`}>{selected && lineTotal != null ? formatMaritimeAmount(lineTotal) : "—"}</output></div>
              <button type="button" onClick={() => removeLine(line.key)} aria-label={"Retirer le produit " + (index + 1)} className="flex h-[2.75rem] items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 text-sm font-semibold text-red-700 hover:bg-red-50"><Trash2 className="size-4" aria-hidden="true" /><span className="xl:sr-only">Retirer</span></button>
            </div>
          </fieldset>;
        })}
        {!lines.length && catalog.length > 0 && (
          <button type="button" onClick={addLine} className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 p-8 text-slate-700 transition hover:border-blue-400 hover:bg-blue-50/50 hover:text-blue-800">
            <Package className="size-7" aria-hidden="true" />
            <span className="font-semibold">Ajouter un premier produit</span>
          </button>
        )}
      </Section>

      {error && <Alert tone="error">{error}</Alert>}

      {/* Barre de validation toujours visible : le total suit la saisie */}
      <div className="sticky bottom-20 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-lg backdrop-blur md:bottom-4">
        <p aria-live="polite" className="text-sm text-slate-700">
          {lines.length} produit{lines.length > 1 ? "s" : ""} · Total général
          <span className="ml-2 text-xl font-bold tabular-nums text-blue-800">{formatMaritimeAmount(total)} Ar</span>
        </p>
        <button type="submit" disabled={saving} className="rounded-xl bg-blue-700 px-6 py-3 font-semibold text-white shadow-sm hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50">{saving ? "Enregistrement..." : savedId || declarationId ? "Enregistrer les modifications" : "Valider et enregistrer"}</button>
      </div>
    </form>
  );
}
