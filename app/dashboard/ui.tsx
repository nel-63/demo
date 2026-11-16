import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, type LucideIcon } from "lucide-react";

// Briques d'interface partagées : mêmes champs, sections et pastilles sur tous les écrans.

export const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-slate-900 shadow-sm placeholder:text-slate-500 disabled:bg-slate-50";
export const withIcon = "pl-10";
export const withSuffix = "pr-14";

// Champ : libellé, icône à gauche, unité à droite, aide sous le champ.
export function Field({
  label,
  hint,
  icon: Icon,
  suffix,
  optional,
  className,
  children,
}: {
  label: string;
  hint?: string;
  icon?: LucideIcon;
  suffix?: string;
  optional?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label className="block">
        <span className="mb-1.5 flex items-baseline justify-between gap-2 text-sm font-medium text-slate-800">
          {label}
          {optional && <span className="text-xs font-normal text-slate-600">facultatif</span>}
        </span>
        <span className="relative block">
          {Icon && <Icon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-600" aria-hidden="true" />}
          {children}
          {suffix && (
            <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm font-medium text-slate-600">{suffix}</span>
          )}
        </span>
      </label>
      {hint && <p className="mt-1.5 text-xs text-slate-600">{hint}</p>}
    </div>
  );
}

// Section de formulaire : pictogramme, titre, explication courte.
export function Section({
  icon: Icon,
  title,
  description,
  action,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-semibold leading-tight text-slate-900">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-slate-700">{description}</p>}
          </div>
        </div>
        {action}
      </header>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

const BADGE_TONES = {
  success: { box: "bg-emerald-50 text-emerald-800 ring-emerald-200", dot: "bg-emerald-600" },
  neutral: { box: "bg-slate-100 text-slate-700 ring-slate-200", dot: "bg-slate-500" },
  warning: { box: "bg-amber-50 text-amber-800 ring-amber-200", dot: "bg-amber-600" },
} as const;

// Pastille de statut : point de couleur + texte, jamais la couleur seule.
export function StatusBadge({ tone, children }: { tone: keyof typeof BADGE_TONES; children: ReactNode }) {
  const style = BADGE_TONES[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${style.box}`}>
      <span aria-hidden="true" className={`size-1.5 rounded-full ${style.dot}`} />
      {children}
    </span>
  );
}

// Information en lecture : pictogramme, libellé discret, valeur en évidence.
export function InfoItem({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <dt className="text-xs text-slate-600">{label}</dt>
        <dd className="break-words text-sm font-medium text-slate-900">{children}</dd>
      </div>
    </div>
  );
}

export function Alert({ tone, children }: { tone: "error" | "success"; children: ReactNode }) {
  const error = tone === "error";
  const Icon = error ? CircleAlert : CircleCheck;
  return (
    <p
      role={error ? "alert" : "status"}
      className={`page-enter flex items-start gap-2 rounded-xl border p-3 text-sm font-medium ${
        error ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"
      }`}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

export function PageHeader({
  title,
  description,
  back,
  children,
}: {
  title: string;
  description?: string;
  back?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="mb-6">
      {back && <div className="mb-3">{back}</div>}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">{title}</h1>
          {description && <p className="mt-1.5 max-w-2xl text-slate-700">{description}</p>}
        </div>
        {children}
      </div>
    </header>
  );
}

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase() || "?";
}
