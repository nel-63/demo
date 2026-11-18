"use client";

import { useCallback, useMemo, useState } from "react";
import { BarChart3, CalendarRange, Coins, Filter, Hash, PieChart, RotateCcw, Scale, TrendingUp } from "lucide-react";

// Explorateur de statistiques : la même mécanique sert au terrestre et au maritime.
// Le serveur envoie des lignes « à plat » ; tout le regroupement se fait ici, donc changer
// de regroupement, de mesure ou de filtre est instantané (aucun rechargement de page).

export type StatRow = {
  /** Identifiant du passage ou de la déclaration : sert à compter sans doublon. */
  ref: string;
  /** Date au format AAAA-MM-JJ. */
  date: string;
  /** Montant en monnaie locale. */
  amount: number;
  /** Quantité dans l'unité de la page (tonnes ou kilos). */
  quantity: number;
  /** Valeur de chaque regroupement possible (régisseur, lieu, produit…). */
  dims: Record<string, string>;
};

export type StatDimension = { key: string; label: string };

type Metric = "amount" | "count" | "quantity";
type ChartMode = "bars" | "donut";

const MONTH = "__month";
const YEAR = "__year";
const OTHERS = "Autres";
const TOP = 8;

const PALETTE = [
  "#1f5638", "#a5532a", "#2563eb", "#d97706", "#7c3aed",
  "#0891b2", "#be185d", "#65a30d", "#475569", "#0f766e",
];
const OTHERS_COLOR = "#94a3b8";

const monthLabel = new Intl.DateTimeFormat("fr-FR", { month: "short", year: "numeric", timeZone: "UTC" });
const dateText = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const formatMonth = (key: string) => monthLabel.format(new Date(`${key}-01T00:00:00Z`));
const number = (value: number, digits = 0) =>
  value.toLocaleString("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const compact = (value: number) =>
  value.toLocaleString("fr-FR", { notation: "compact", maximumFractionDigits: 1 });

function isoDaysAgo(days: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

type Group = { key: string; label: string; amount: number; quantity: number; refs: Set<string>; parts: Map<string, number> };

export default function StatsExplorer({
  rows,
  dimensions,
  currency,
  quantity,
  entity,
  defaultDimension,
}: {
  rows: StatRow[];
  dimensions: StatDimension[];
  currency: string;
  quantity: { label: string; unit: string; digits: number };
  entity: { singular: string; plural: string };
  defaultDimension: string;
}) {
  const allDimensions = useMemo<StatDimension[]>(
    () => [...dimensions, { key: MONTH, label: "Mois" }, { key: YEAR, label: "Année" }],
    [dimensions],
  );
  const [grain, setGrain] = useState<"month" | "year">("month");
  const [metric, setMetric] = useState<Metric>("amount");
  const [dimension, setDimension] = useState(defaultDimension);
  const [split, setSplit] = useState("");
  const [mode, setMode] = useState<ChartMode>("bars");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});

  const isTime = dimension === MONTH || dimension === YEAR;
  const valueOf = (row: StatRow, key: string) =>
    key === MONTH ? row.date.slice(0, 7) : key === YEAR ? row.date.slice(0, 4) : row.dims[key] || "—";
  const labelOf = (key: string, value: string) => (key === MONTH ? formatMonth(value) : value);

  const filterOptions = useMemo(
    () => Object.fromEntries(
      dimensions.map((dim) => [dim.key, [...new Set(rows.map((row) => row.dims[dim.key] || "—"))].sort((a, b) => a.localeCompare(b, "fr"))]),
    ) as Record<string, string[]>,
    [rows, dimensions],
  );

  const filtered = useMemo(
    () => rows.filter((row) => {
      if (from && row.date < from) return false;
      if (to && row.date > to) return false;
      return Object.entries(filters).every(([key, value]) => !value || (row.dims[key] || "—") === value);
    }),
    [rows, from, to, filters],
  );

  const totals = useMemo(() => {
    const refs = new Set<string>();
    let amount = 0;
    let qty = 0;
    for (const row of filtered) { refs.add(row.ref); amount += row.amount; qty += row.quantity; }
    return { amount, qty, count: refs.size };
  }, [filtered]);

  const measure = useCallback(
    (group: { amount: number; quantity: number; refs: Set<string> }) =>
      metric === "amount" ? group.amount : metric === "quantity" ? group.quantity : group.refs.size,
    [metric],
  );
  const metricName = metric === "amount" ? `Montant (${currency})` : metric === "quantity" ? `${quantity.label} (${quantity.unit})` : entity.plural;
  const formatMetric = (value: number) =>
    metric === "amount" ? `${number(value)} ${currency}` : metric === "quantity" ? `${number(value, quantity.digits)} ${quantity.unit}` : number(value);
  const formatShort = (value: number) =>
    metric === "amount" ? compact(value) : metric === "quantity" ? `${compact(value)} ${quantity.unit}` : number(value);

  // Regroupement principal, classé du plus grand au plus petit (ou chronologique pour les mois).
  const groups = useMemo(() => {
    const map = new Map<string, Group>();
    for (const row of filtered) {
      const key = valueOf(row, dimension);
      let group = map.get(key);
      if (!group) {
        group = { key, label: labelOf(dimension, key), amount: 0, quantity: 0, refs: new Set(), parts: new Map() };
        map.set(key, group);
      }
      group.amount += row.amount;
      group.quantity += row.quantity;
      group.refs.add(row.ref);
      if (split) {
        const part = valueOf(row, split);
        const value = metric === "amount" ? row.amount : metric === "quantity" ? row.quantity : 0;
        group.parts.set(part, (group.parts.get(part) ?? 0) + value);
      }
    }
    const list = [...map.values()];
    if (isTime) return list.sort((a, b) => a.key.localeCompare(b.key));
    return list.sort((a, b) => measure(b) - measure(a) || a.label.localeCompare(b.label, "fr"));
  }, [filtered, dimension, split, metric, measure, isTime]);

  // Pour le comptage, la ventilation se fait en nombre de lignes distinctes par sous-groupe.
  const countParts = useMemo(() => {
    if (!split || metric !== "count") return null;
    const map = new Map<string, Map<string, Set<string>>>();
    for (const row of filtered) {
      const key = valueOf(row, dimension);
      const part = valueOf(row, split);
      const inner = map.get(key) ?? new Map<string, Set<string>>();
      const refs = inner.get(part) ?? new Set<string>();
      refs.add(row.ref);
      inner.set(part, refs);
      map.set(key, inner);
    }
    return map;
  }, [filtered, dimension, split, metric]);

  const partValue = (group: Group, part: string) =>
    metric === "count" ? countParts?.get(group.key)?.get(part)?.size ?? 0 : group.parts.get(part) ?? 0;

  // Sous-groupes de la ventilation : les plus gros gardent leur couleur, le reste devient « Autres ».
  const splitKeys = useMemo(() => {
    if (!split) return [] as string[];
    const sums = new Map<string, number>();
    for (const group of groups) {
      const parts = metric === "count"
        ? [...(countParts?.get(group.key)?.entries() ?? [])].map(([k, v]) => [k, v.size] as const)
        : [...group.parts.entries()];
      for (const [part, value] of parts) sums.set(part, (sums.get(part) ?? 0) + value);
    }
    const ranked = [...sums.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
    return ranked.length > TOP ? [...ranked.slice(0, TOP - 1), OTHERS] : ranked;
  }, [groups, split, metric, countParts]);

  const colorOfPart = (part: string) => (part === OTHERS ? OTHERS_COLOR : PALETTE[splitKeys.indexOf(part) % PALETTE.length]);
  const splitSegments = (group: Group) => {
    const keep = new Set(splitKeys);
    const all = metric === "count"
      ? [...(countParts?.get(group.key)?.keys() ?? [])]
      : [...group.parts.keys()];
    const segments = new Map<string, number>();
    for (const part of all) {
      const target = keep.has(part) ? part : OTHERS;
      segments.set(target, (segments.get(target) ?? 0) + partValue(group, part));
    }
    return splitKeys
      .map((part) => ({ part, value: segments.get(part) ?? 0 }))
      .filter((segment) => segment.value > 0);
  };

  // Lignes affichées dans le graphique : les plus grandes, le reste regroupé (sauf pour les mois).
  const chartGroups = useMemo(() => {
    if (isTime || groups.length <= TOP + 2) return groups;
    const head = groups.slice(0, TOP);
    const rest = groups.slice(TOP);
    const others: Group = { key: OTHERS, label: `${OTHERS} (${rest.length})`, amount: 0, quantity: 0, refs: new Set(), parts: new Map() };
    for (const group of rest) {
      others.amount += group.amount;
      others.quantity += group.quantity;
      group.refs.forEach((ref) => others.refs.add(ref));
      group.parts.forEach((value, part) => others.parts.set(part, (others.parts.get(part) ?? 0) + value));
      countParts?.get(group.key)?.forEach((refs, part) => {
        const inner = countParts.get(OTHERS) ?? new Map<string, Set<string>>();
        const set = inner.get(part) ?? new Set<string>();
        refs.forEach((ref) => set.add(ref));
        inner.set(part, set);
        countParts.set(OTHERS, inner);
      });
    }
    return [...head, others];
  }, [groups, isTime, countParts]);

  const grandTotal = groups.reduce((sum, group) => sum + measure(group), 0);
  const maxValue = Math.max(...chartGroups.map(measure), 0);

  // Répartition dans le temps (mois ou années), jours sans activité compris, entre les deux dates.
  const timeline = useMemo(() => {
    const size = grain === "year" ? 4 : 7;
    const map = new Map<string, Group>();
    const label = (key: string) => (grain === "year" ? key : formatMonth(key));
    for (const row of filtered) {
      const key = row.date.slice(0, size);
      const group = map.get(key) ?? { key, label: label(key), amount: 0, quantity: 0, refs: new Set<string>(), parts: new Map<string, number>() };
      group.amount += row.amount;
      group.quantity += row.quantity;
      group.refs.add(row.ref);
      map.set(key, group);
    }
    if (map.size === 0) return [];
    const keys = [...map.keys()].sort();
    const start = (from || filtered.reduce((min, row) => (row.date < min ? row.date : min), "9999")).slice(0, size);
    const end = (to || filtered.reduce((max, row) => (row.date > max ? row.date : max), "0000")).slice(0, size);
    const first = start < keys[0] ? start : keys[0];
    const last = end > keys[keys.length - 1] ? end : keys[keys.length - 1];
    const result: Group[] = [];
    let year = Number(first.slice(0, 4));
    let month = grain === "year" ? 1 : Number(first.slice(5, 7));
    for (let guard = 0; guard < 1200; guard += 1) {
      const key = grain === "year" ? String(year) : `${year}-${String(month).padStart(2, "0")}`;
      if (key > last) break;
      result.push(map.get(key) ?? { key, label: label(key), amount: 0, quantity: 0, refs: new Set<string>(), parts: new Map<string, number>() });
      if (grain === "year") year += 1;
      else if (month === 12) { month = 1; year += 1; } else month += 1;
    }
    return result;
  }, [filtered, grain, from, to]);
  const timelineMax = Math.max(...timeline.map(measure), 0);

  const top = groups[0];
  const topShare = top && grandTotal > 0 ? (measure(top) / grandTotal) * 100 : 0;
  const valueFilters = Object.values(filters).filter(Boolean).length;
  const dimensionLabel = allDimensions.find((dim) => dim.key === dimension)?.label ?? "";
  const colorOfGroup = (index: number, group: Group) =>
    group.key === OTHERS ? OTHERS_COLOR : PALETTE[index % PALETTE.length];

  function reset() {
    setFilters({});
  }
  function preset(days: number | "year") {
    setTo("");
    setFrom(days === "year" ? `${new Date().getUTCFullYear()}-01-01` : isoDaysAgo(days));
  }

  const selectClass = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm";
  const segmentButton = (active: boolean) =>
    `inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
      active ? "bg-blue-800 text-white shadow-sm" : "text-slate-700 hover:bg-slate-100"
    }`;

  return (
    <div className="space-y-6">
      {/* Chiffres clés : l'argent d'abord */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 shadow-sm sm:col-span-2 xl:col-span-2">
          <p className="flex items-center gap-2 text-sm font-medium text-emerald-900"><Coins className="size-4" aria-hidden="true" />Montant total</p>
          <p className="mt-2 break-words text-3xl font-bold tracking-tight text-emerald-900 md:text-4xl">{number(totals.amount)} {currency}</p>
          <p className="mt-1 text-sm text-emerald-900/80">
            {totals.count > 0 ? `Moyenne de ${number(totals.amount / totals.count)} ${currency} par ${entity.singular}` : "Aucune donnée sur cette sélection"}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="flex items-center gap-2 text-sm font-medium text-slate-700"><Hash className="size-4" aria-hidden="true" />{entity.plural[0].toUpperCase() + entity.plural.slice(1)}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{number(totals.count)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="flex items-center gap-2 text-sm font-medium text-slate-700"><Scale className="size-4" aria-hidden="true" />{quantity.label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{number(totals.qty, quantity.digits)} {quantity.unit}</p>
        </div>
      </div>

      {/* Période : de la date X à la date Y */}
      <section aria-label="Période" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="stat-from" className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-800"><CalendarRange className="size-4" aria-hidden="true" />Du</label>
            <input id="stat-from" type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} className={selectClass} />
          </div>
          <div>
            <label htmlFor="stat-to" className="mb-1.5 block text-sm font-medium text-slate-800">Au</label>
            <input id="stat-to" type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} className={selectClass} />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => preset(30)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50">30 jours</button>
            <button type="button" onClick={() => preset(90)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50">3 mois</button>
            <button type="button" onClick={() => preset("year")} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50">Cette année</button>
            {(from || to) && (
              <button type="button" onClick={() => { setFrom(""); setTo(""); }} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-blue-700 hover:underline"><RotateCcw className="size-4" aria-hidden="true" />Toute la période</button>
            )}
          </div>
        </div>
      </section>

      {/* Réglages */}
      <section aria-label="Réglages du graphique" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <label htmlFor="stat-dimension" className="mb-1.5 block text-sm font-medium text-slate-800">Regrouper par</label>
            <select id="stat-dimension" className={selectClass} value={dimension} onChange={(event) => { setDimension(event.target.value); if (event.target.value === split) setSplit(""); }}>
              {allDimensions.map((dim) => <option key={dim.key} value={dim.key}>{dim.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="stat-split" className="mb-1.5 block text-sm font-medium text-slate-800">Détailler par <span className="font-normal text-slate-600">(facultatif)</span></label>
            <select id="stat-split" className={selectClass} value={split} disabled={mode === "donut"} onChange={(event) => setSplit(event.target.value)}>
              <option value="">Aucun détail</option>
              {allDimensions.filter((dim) => dim.key !== dimension).map((dim) => <option key={dim.key} value={dim.key}>{dim.label}</option>)}
            </select>
          </div>
          <div>
            <span className="mb-1.5 block text-sm font-medium text-slate-800">Mesure</span>
            <div role="group" aria-label="Mesure" className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
              <button type="button" aria-pressed={metric === "amount"} onClick={() => setMetric("amount")} className={segmentButton(metric === "amount")}>Argent</button>
              <button type="button" aria-pressed={metric === "count"} onClick={() => setMetric("count")} className={segmentButton(metric === "count")}>Nombre</button>
              <button type="button" aria-pressed={metric === "quantity"} onClick={() => setMetric("quantity")} className={segmentButton(metric === "quantity")}>{quantity.unit === "t" ? "Tonnage" : "Quantité"}</button>
            </div>
          </div>
          <div>
            <span className="mb-1.5 block text-sm font-medium text-slate-800">Type de graphique</span>
            <div role="group" aria-label="Type de graphique" className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
              <button type="button" aria-pressed={mode === "bars"} onClick={() => setMode("bars")} className={segmentButton(mode === "bars")}><BarChart3 className="size-4" aria-hidden="true" />Barres</button>
              <button type="button" aria-pressed={mode === "donut"} onClick={() => { setMode("donut"); setSplit(""); }} className={segmentButton(mode === "donut")}><PieChart className="size-4" aria-hidden="true" />Anneau</button>
            </div>
          </div>
        </div>

        <details className="group mt-4 border-t border-slate-200 pt-4" open={valueFilters > 0}>
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-slate-800">
            <Filter className="size-4" aria-hidden="true" />
            Filtrer les données
            {valueFilters > 0 && <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-800">{valueFilters}</span>}
          </summary>
          <div className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {dimensions.map((dim) => (
                <div key={dim.key}>
                  <label htmlFor={`stat-filter-${dim.key}`} className="mb-1.5 block text-sm font-medium text-slate-800">{dim.label}</label>
                  <select id={`stat-filter-${dim.key}`} className={selectClass} value={filters[dim.key] ?? ""} onChange={(event) => setFilters((current) => ({ ...current, [dim.key]: event.target.value }))}>
                    <option value="">Tous</option>
                    {filterOptions[dim.key]?.map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </div>
              ))}
            </div>
            {valueFilters > 0 && (
              <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:underline">
                <RotateCcw className="size-4" aria-hidden="true" />Réinitialiser les filtres
              </button>
            )}
          </div>
        </details>
      </section>

      {filtered.length === 0 ? (
        <p className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-10 text-center text-slate-700">
          Aucune donnée pour cette sélection.
        </p>
      ) : (
        <>
          {/* Graphique principal */}
          <section aria-label={`${metricName} par ${dimensionLabel.toLowerCase()}`} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <header className="mb-1 flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{metricName} par {dimensionLabel.toLowerCase()}</h2>
                {top && grandTotal > 0 && !isTime && (
                  <p className="mt-0.5 text-sm text-slate-700">
                    <span className="font-semibold text-slate-900">{top.label}</span> arrive en tête avec {formatMetric(measure(top))}, soit {number(topShare, topShare < 10 ? 1 : 0)} % du total.
                  </p>
                )}
              </div>
              <p className="text-sm font-semibold text-slate-900">Total : {formatMetric(grandTotal)}</p>
            </header>

            {splitKeys.length > 0 && mode === "bars" && (
              <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-800" aria-label="Légende">
                {splitKeys.map((part) => (
                  <li key={part} className="flex items-center gap-1.5">
                    <span aria-hidden="true" className="size-2.5 rounded-sm" style={{ background: colorOfPart(part) }} />
                    {labelOf(split, part)}
                  </li>
                ))}
              </ul>
            )}

            {mode === "bars" ? (
              <ol className="mt-4 space-y-2.5">
                {chartGroups.map((group, index) => {
                  const value = measure(group);
                  const width = maxValue > 0 ? (value / maxValue) * 100 : 0;
                  const segments = split ? splitSegments(group) : [];
                  const segmentsTotal = segments.reduce((sum, segment) => sum + segment.value, 0);
                  return (
                    <li key={group.key} className="grid grid-cols-[minmax(5.5rem,10rem)_1fr] items-center gap-3 sm:grid-cols-[12rem_1fr]">
                      <span className="truncate text-right text-sm font-medium text-slate-900" title={group.label}>{group.label}</span>
                      <div className="flex items-center gap-2">
                        <div className="h-7 min-w-0 flex-1">
                          <div className="bar-grow flex h-full overflow-hidden rounded-r-lg bg-slate-100" style={{ width: `${Math.max(width, value > 0 ? 1.5 : 0)}%` }}>
                            {split && segmentsTotal > 0 ? segments.map((segment) => (
                              <span
                                key={segment.part}
                                title={`${labelOf(split, segment.part)} : ${formatMetric(segment.value)}`}
                                className="h-full border-r border-white/70 last:border-r-0"
                                style={{ width: `${(segment.value / segmentsTotal) * 100}%`, background: colorOfPart(segment.part) }}
                              />
                            )) : (
                              <span className="h-full w-full" style={{ background: colorOfGroup(index, group) }} />
                            )}
                          </div>
                        </div>
                        <span className="w-28 shrink-0 text-right text-sm font-semibold tabular-nums text-slate-900 sm:w-36">{formatMetric(value)}</span>
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <Donut
                items={chartGroups.map((group, index) => ({ label: group.label, value: measure(group), color: colorOfGroup(index, group) }))}
                total={grandTotal}
                format={formatMetric}
                centerLabel={metricName}
              />
            )}
          </section>

          {/* Répartition dans le temps */}
          {timeline.length > 0 && (
            <section aria-label="Répartition dans le temps" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <header className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900"><TrendingUp className="size-5 text-blue-700" aria-hidden="true" />Répartition {grain === "year" ? "par année" : "par mois"}</h2>
                  <p className="mt-0.5 text-sm text-slate-700">
                    {metricName}{from || to ? `, ${from ? `du ${dateText(from)}` : "depuis le début"}${to ? ` au ${dateText(to)}` : " à aujourd’hui"}` : ", sur toute la période"}.
                  </p>
                </div>
                <div role="group" aria-label="Découpage du temps" className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                  <button type="button" aria-pressed={grain === "month"} onClick={() => setGrain("month")} className={segmentButton(grain === "month")}>Mois</button>
                  <button type="button" aria-pressed={grain === "year"} onClick={() => setGrain("year")} className={segmentButton(grain === "year")}>Années</button>
                </div>
              </header>
              <div className="mt-5 overflow-x-auto">
                <ol className="flex h-56 min-w-max items-end gap-3 border-b border-slate-300 px-1">
                  {timeline.map((group) => {
                    const value = measure(group);
                    const height = timelineMax > 0 ? (value / timelineMax) * 100 : 0;
                    return (
                      <li key={group.key} className="flex h-full w-16 flex-col items-center justify-end gap-1" title={`${group.label} : ${formatMetric(value)}`}>
                        <span className="text-[11px] font-semibold tabular-nums text-slate-800">{formatShort(value)}</span>
                        <span className="block w-full rounded-t-md bg-blue-700" style={{ height: `${Math.max(height, value > 0 ? 2 : 0)}%` }} />
                      </li>
                    );
                  })}
                </ol>
                <ol className="flex min-w-max gap-3 px-1 pt-1.5">
                  {timeline.map((group) => (
                    <li key={group.key} className="w-16 text-center text-[11px] text-slate-700">{group.label}</li>
                  ))}
                </ol>
              </div>
            </section>
          )}

          {/* Tableau détaillé : les mêmes chiffres, lisibles ligne par ligne */}
          <section aria-label="Détail chiffré" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-lg font-semibold text-slate-900">Détail par {dimensionLabel.toLowerCase()}</h2>
            <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-slate-50 text-slate-700">
                  <tr>
                    <th className="px-3 py-2.5 font-medium">{dimensionLabel}</th>
                    <th className="px-3 py-2.5 text-right font-medium">Montant ({currency})</th>
                    <th className="px-3 py-2.5 text-right font-medium">Part</th>
                    <th className="px-3 py-2.5 text-right font-medium">{entity.plural[0].toUpperCase() + entity.plural.slice(1)}</th>
                    <th className="px-3 py-2.5 text-right font-medium">{quantity.label} ({quantity.unit})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {groups.map((group, index) => (
                    <tr key={group.key}>
                      <td className="px-3 py-2.5 font-medium text-slate-900">
                        <span className="flex items-center gap-2">
                          <span aria-hidden="true" className="size-2.5 shrink-0 rounded-sm" style={{ background: index < TOP || isTime ? PALETTE[index % PALETTE.length] : OTHERS_COLOR }} />
                          {group.label}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{number(group.amount)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">{totals.amount > 0 ? `${number((group.amount / totals.amount) * 100, 1)} %` : "—"}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{number(group.refs.size)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{number(group.quantity, quantity.digits)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-slate-300 bg-slate-50 font-semibold text-slate-900">
                  <tr>
                    <td className="px-3 py-2.5">Total</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{number(totals.amount)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{totals.amount > 0 ? "100 %" : "—"}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{number(totals.count)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{number(totals.qty, quantity.digits)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

// Anneau : part de chaque groupe dans le total, avec légende chiffrée.
function Donut({
  items,
  total,
  format,
  centerLabel,
}: {
  items: { label: string; value: number; color: string }[];
  total: number;
  format: (value: number) => string;
  centerLabel: string;
}) {
  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  const visible = items.filter((item) => item.value > 0);

  return (
    <div className="mt-4 flex flex-col items-center gap-6 md:flex-row md:items-center md:justify-center">
      <div className="relative size-56 shrink-0">
        <svg viewBox="0 0 200 200" className="size-full -rotate-90" role="img" aria-label={`Répartition : ${centerLabel}`}>
          <circle cx="100" cy="100" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="32" />
          {total > 0 && visible.map((item) => {
            const length = (item.value / total) * circumference;
            const circle = (
              <circle
                key={item.label}
                cx="100" cy="100" r={radius} fill="none"
                stroke={item.color} strokeWidth="32"
                strokeDasharray={`${Math.max(length - 1, 0)} ${circumference - Math.max(length - 1, 0)}`}
                strokeDashoffset={-offset}
              >
                <title>{`${item.label} : ${format(item.value)}`}</title>
              </circle>
            );
            offset += length;
            return circle;
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-10 text-center">
          <span className="text-xs text-slate-700">Total</span>
          <span className="text-sm font-bold leading-tight text-slate-900">{format(total)}</span>
        </div>
      </div>
      <ul className="w-full max-w-md space-y-1.5">
        {visible.map((item) => (
          <li key={item.label} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2 text-slate-900">
              <span aria-hidden="true" className="size-2.5 shrink-0 rounded-sm" style={{ background: item.color }} />
              <span className="truncate">{item.label}</span>
            </span>
            <span className="shrink-0 tabular-nums text-slate-900">
              <span className="font-semibold">{format(item.value)}</span>
              <span className="ml-2 text-slate-700">{total > 0 ? `${number((item.value / total) * 100, 1)} %` : ""}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
