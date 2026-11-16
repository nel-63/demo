import type { ReactNode } from "react";

// Le template est recréé à chaque navigation : le contenu apparaît en douceur au changement d'écran.
export default function DashboardTemplate({ children }: { children: ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
