import Link from "next/link";
import type { Route } from "next";
import type { ReactNode } from "react";
import {
  CalendarDays,
  Database,
  LayoutGrid,
  PlugZap,
  ShieldCheck,
  UsersRound
} from "lucide-react";

import { getGovernedNavigationItems } from "@/features/platform/governance";
import { roleLabels } from "@/features/rbac/permissions";
import type { PortalUserContext } from "@/features/rbac/types";
import { cn } from "@/lib/utils";
import type { FeatureIconKey } from "@/types/feature";

const iconMap: Record<FeatureIconKey, typeof LayoutGrid> = {
  "layout-grid": LayoutGrid,
  "calendar-days": CalendarDays,
  database: Database,
  "users-round": UsersRound,
  "plug-zap": PlugZap,
  "shield-check": ShieldCheck
};

type AppShellProps = {
  children: ReactNode;
  title: string;
  description: string;
  userContext: PortalUserContext;
};

export async function AppShell({ children, title, description, userContext }: AppShellProps) {
  const navItems = await getGovernedNavigationItems(userContext);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div>
          <p className="eyebrow">Zenius</p>
          <h1 className="brand">Enterprise Portal</h1>
          <p className="sidebar-copy">
            A modular operating layer for internal collaboration, talent, and delivery systems.
          </p>
          <div className="role-badge-group">
            <span className="role-badge">{roleLabels[userContext.role]}</span>
            <span className="role-meta">{userContext.source}</span>
          </div>
        </div>
        <nav className="nav">
          {navItems.map(({ href, icon, label, status }) => {
            const Icon = iconMap[icon];
            return (
              <Link key={href} href={href as Route} className="nav-link">
                <Icon size={16} />
                <span>
                  {label}
                  {status !== "active" ? ` (${status})` : ""}
                </span>
              </Link>
            );
          })}
        </nav>
      </aside>
      <main className="content">
        <header className="hero">
          <p className="eyebrow">Employee Workspace</p>
          <div className="hero-copy">
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
        </header>
        <section className={cn("panel", "page-panel")}>{children}</section>
      </main>
    </div>
  );
}
