import Link from "next/link";
import { BarChart3, ListOrdered } from "lucide-react";

// Deux vues des statistiques maritimes : les graphiques et la liste détaillée par bateau.
export default function MaritimeStatsTabs({ current }: { current: "charts" | "detail" }) {
  const tabs = [
    { id: "charts", href: "/dashboard/maritime-statistics", label: "Graphiques", icon: BarChart3 },
    { id: "detail", href: "/dashboard/maritime-statistics/detail", label: "Détail par bateau", icon: ListOrdered },
  ] as const;

  return (
    <nav aria-label="Vues des statistiques maritimes" className="mb-6 inline-flex gap-1 rounded-xl bg-slate-100 p-1">
      {tabs.map((tab) => {
        const active = tab.id === current;
        const Icon = tab.icon;
        return (
          <Link
            key={tab.id}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              active ? "bg-white text-blue-800 shadow-sm" : "text-slate-700 hover:text-slate-900"
            }`}
          >
            <Icon className="size-4" aria-hidden="true" />
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
