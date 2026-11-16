"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import DetailsDrawer, { KindIcon } from "./details-drawer";

const cardClass =
  "group relative block w-full cursor-pointer overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md";

// Teinte de la pastille selon le type de donnée : repère rapide sans lire le libellé.
const TONES: Record<string, string> = {
  tonnage: "bg-clay-50 text-clay-700",
  paid: "bg-emerald-50 text-emerald-700",
};

// « 1 234,5 t » → nombre, décimales et texte autour, pour pouvoir animer le chiffre.
function parseValue(value: string | number) {
  const text = String(value);
  const match = text.match(/^(\d[\d\s\u00a0\u202f]*)(?:,(\d+))?(.*)$/);
  if (!match) return null;
  const decimals = match[2]?.length ?? 0;
  const number = Number(`${match[1].replace(/[\s\u00a0\u202f]/g, "")}${decimals ? `.${match[2]}` : ""}`);
  if (!Number.isFinite(number)) return null;
  return { number, decimals, suffix: match[3] };
}

// Compte jusqu'à la valeur à l'affichage. Le rendu serveur montre déjà la valeur finale,
// et rien ne bouge si la personne préfère moins d'animations.
function CountUp({ value }: { value: string | number }) {
  const parsed = parseValue(value);
  const [shown, setShown] = useState<number | null>(null);

  useEffect(() => {
    if (!parsed || parsed.number === 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const start = performance.now();
    const duration = 900;
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      setShown(parsed.number * (1 - Math.pow(1 - progress, 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
      else setShown(null);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parsed?.number]);

  if (!parsed || shown === null) return <>{value}</>;
  return (
    <>
      {shown.toLocaleString("fr-FR", { minimumFractionDigits: parsed.decimals, maximumFractionDigits: parsed.decimals })}
      {parsed.suffix}
    </>
  );
}

// Hook commun : ouvre le panneau et rend le focus au bouton à la fermeture.
function useDrawer() {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);
  return { open, setOpen, triggerRef, close };
}

export function StatCard({
  label,
  value,
  description,
  kind,
}: {
  label: string;
  value: string | number;
  description: string;
  kind: string;
}) {
  const { open, setOpen, triggerRef, close } = useDrawer();

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className={`${cardClass} p-5`}
      >
        <span className="flex items-start justify-between gap-3">
          <span className="text-sm font-medium text-slate-700">{label}</span>
          <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${TONES[kind] ?? "bg-blue-50 text-blue-700"}`}>
            <KindIcon kind={kind} className="size-5" />
          </span>
        </span>
        <span className="mt-2 block break-words text-3xl font-bold tracking-tight text-slate-900">
          <CountUp value={value} />
        </span>
        <span className="mt-2 block text-sm text-slate-600">{description}</span>
        <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-slate-700 group-hover:text-blue-700">
          Voir le détail
          <ArrowRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </button>
      {open && <DetailsDrawer kind={kind} label={label} onClose={close} />}
    </>
  );
}
