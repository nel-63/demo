"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  MapPin,
  Package,
  Route,
  ShieldCheck,
  Ship,
  ChartNoAxesColumn,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";

type Item = { href: string; label: string; icon: LucideIcon; exact?: boolean; group?: string };

const ADMIN_ITEMS: Item[] = [
  { href: "/dashboard", label: "Tableau de bord", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/passages", label: "Passages", icon: Route, group: "Terrestre" },
  { href: "/dashboard/products", label: "Produits", icon: Package, group: "Terrestre" },
  { href: "/dashboard/locations", label: "Lieux", icon: MapPin, group: "Terrestre" },
  { href: "/dashboard/supervisors", label: "Régisseurs", icon: UserCog, group: "Terrestre" },
  { href: "/dashboard/statistics", label: "Statistiques", icon: ChartNoAxesColumn, group: "Terrestre" },
  { href: "/dashboard/maritime-statistics", label: "Statistiques", icon: ChartNoAxesColumn, group: "Maritime" },
  { href: "/dashboard/maritime-users", label: "Utilisateurs", icon: Users, group: "Maritime" },
  { href: "/dashboard/maritime-product-types", label: "Produits", icon: Ship, group: "Maritime" },
  { href: "/dashboard/audit", label: "Journal d'audit", icon: ShieldCheck, group: "Suivi" },
];

const SUPERVISOR_ITEMS: Item[] = [
  { href: "/dashboard", label: "Tableau de bord", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/passages", label: "Passages", icon: Route },
  { href: "/dashboard/statistics", label: "Statistiques", icon: ChartNoAxesColumn },
];

const MARITIME_ITEMS: Item[] = [
  { href: "/dashboard/maritime", label: "Nouveau passage", icon: Ship },
];

export default function NavLinks({
  role,
  variant,
}: {
  role: string;
  variant: "sidebar" | "bottom";
}) {
  const pathname = usePathname();
  const items =
    role === "ADMIN" ? ADMIN_ITEMS
      : role === "SUPERVISOR" ? SUPERVISOR_ITEMS
        : role === "USER_MAR" ? MARITIME_ITEMS
          : [];

  return (
    <ul
      className={
        variant === "sidebar"
          ? "space-y-0.5"
          : "flex overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      }
    >
      {items.map((item, index) => {
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        const newGroup = variant === "sidebar" && item.group && item.group !== items[index - 1]?.group;

        const className =
          variant === "sidebar"
            ? `relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-white/10 text-white"
                  : "text-blue-100/80 hover:bg-white/5 hover:text-white"
              }`
            : `flex min-h-16 min-w-20 flex-col items-center justify-center gap-1 px-2 py-2 text-xs font-semibold transition-colors ${
                active ? "text-blue-700" : "text-slate-700 hover:text-slate-900"
              }`;

        return (
          <li key={item.href} className={variant === "bottom" ? "flex-1" : undefined}>
            {newGroup && (
              <p className="mb-1 mt-5 px-3 text-xs font-medium text-blue-200/70">{item.group}</p>
            )}
            <Link href={item.href} aria-current={active ? "page" : undefined} className={className}>
              {variant === "sidebar" && active && (
                <span aria-hidden="true" className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-emerald-300" />
              )}
              {variant === "bottom" ? (
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                    active ? "bg-blue-100" : ""
                  }`}
                >
                  <Icon className="size-5 shrink-0" aria-hidden="true" />
                </span>
              ) : (
                <Icon className={`size-5 shrink-0 ${active ? "text-emerald-300" : ""}`} aria-hidden="true" />
              )}
              <span>{item.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
