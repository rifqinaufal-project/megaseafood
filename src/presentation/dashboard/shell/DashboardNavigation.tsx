"use client";

import Link from "next/link";
import {
  Boxes,
  CreditCard,
  Database,
  FileText,
  LayoutDashboard,
  Settings,
  ShoppingBag,
  Store,
  Truck,
  Wallet,
  WalletCards,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/src/components/ui/tooltip";
import type { Module } from "@/src/domain/dashboard";
import { cn } from "@/src/lib/utils";
import { workspaceNavLabels } from "../workspace-navigation";
import { dashboardPathForTarget } from "../workspace-routing";

const modules = ["lapak", "resto", "online"] as const;
const moduleIcons = { lapak: Store, resto: Store, online: ShoppingBag };
const switcherLabels = { lapak: "Lapak", resto: "Resto", online: "Online" };
type Workspace = (typeof modules)[number];
type WorkspaceModule = Exclude<Module, "overview">;
type WorkspacePageLabel = (typeof workspaceNavLabels)[Workspace][number];
const pageIcons = {
  Dashboard: LayoutDashboard,
  Laporan: FileText,
  Batch: Boxes,
  Tagihan: ShoppingBag,
  Komisi: WalletCards,
  Pengadaan: Truck,
  Pengeluaran: CreditCard,
  "Dana Plastik": Wallet,
  Stok: Database,
  Invoice: FileText,
  Pesanan: ShoppingBag,
  Pembayaran: CreditCard,
  Utang: WalletCards,
  Restoran: Store,
  Supplier: Truck,
} satisfies Record<WorkspacePageLabel, typeof LayoutDashboard>;

const workspaces = modules.map((module) => ({
  module,
  label: switcherLabels[module],
  href: dashboardPathForTarget(module),
  icon: moduleIcons[module],
  links: workspaceNavLabels[module].map((label) => ({
    label,
    href: dashboardPathForTarget(module, module === "online" && label === "Pesanan" ? "Invoice" : label),
    icon: pageIcons[label],
  })),
}));

const linkStyle =
  "relative flex min-h-11 items-center gap-3 rounded-md px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring lg:min-h-9";
const generalLinks = [{
  label: "Pengaturan",
  href: dashboardPathForTarget("overview", "Pengaturan"),
  icon: Settings,
}] as const;

const activeStyle = "bg-dashboard-canvas font-semibold text-foreground";

/** Render identical navigation groups in the desktop rail and mobile sheet. */
export function DashboardNavigation({
  module,
  workspaceModule,
  sectionPath,
  compact = false,
  onNavigate,
}: {
  module?: Module;
  /** Keep a workspace menu visible on general pages such as Settings. */
  workspaceModule?: WorkspaceModule;
  /** Canonical list URL, also set when one of its records is open. */
  sectionPath?: string;
  compact?: boolean;
  onNavigate: (destination: string) => boolean;
}) {
  const workspace = workspaces.find((item) => item.module === workspaceModule);
  const devidenHref = dashboardPathForTarget("overview", "Deviden");
  const devidenLink = (
    <Link
      className={cn(linkStyle, compact && "justify-center px-0", sectionPath === devidenHref && activeStyle)}
      href={devidenHref}
      aria-label="Deviden"
      aria-current={sectionPath === devidenHref ? "page" : undefined}
      onNavigate={(event) => { if (!onNavigate(devidenHref)) event.preventDefault(); }}
    >
      <Wallet size={17} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
      {!compact && <span>Deviden</span>}
    </Link>
  );

  return (
    <nav aria-label="Navigasi utama" className="flex min-h-0 flex-1 flex-col">
      <div className={cn("shrink-0 px-3 pb-2", compact && "px-2.5")}>
        {compact ? (
          <Tooltip>
            <TooltipTrigger render={devidenLink} />
            <TooltipContent side="right" className="dashboard-night">Deviden</TooltipContent>
          </Tooltip>
        ) : devidenLink}
      </div>
      <div className={cn("shrink-0 px-3 pb-2", compact && "px-2.5")}>
        <ul aria-label="Pilih workspace" className={cn("workspace-switcher grid grid-cols-3 gap-1 rounded-xl bg-dashboard-canvas p-1", compact && "grid-cols-1")}>
          {workspaces.map(({ module: id, label, href, icon: Icon }) => {
            const link = (
              <Link
                href={href}
                aria-label={label}
                aria-current={module === id ? "true" : undefined}
                data-active={module === id ? "true" : undefined}
                className={cn("workspace-switcher-link flex min-h-11 items-center justify-center rounded-lg text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring lg:min-h-9", module === id && "bg-secondary font-semibold text-foreground")}
                onNavigate={(event) => { if (!onNavigate(href)) event.preventDefault(); }}
              >
                {compact ? <Icon size={18} strokeWidth={1.8} aria-hidden="true" /> : label}
              </Link>
            );
            return (
              <li key={id}>
                {compact ? (
                  <Tooltip>
                    <TooltipTrigger render={link} />
                    <TooltipContent side="right" className="dashboard-night">{label}</TooltipContent>
                  </Tooltip>
                ) : link}
              </li>
            );
          })}
        </ul>
      </div>
      {workspace && (
        <ul
          aria-label={`Menu ${workspace.label}`}
          className={cn(
            "flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain pb-3",
            compact ? "px-2" : "px-3",
          )}
        >
          {workspace.links.map(({ href, label, icon: Icon }) => {
            const link = (
              <Link
                className={cn(
                  linkStyle,
                  compact && "justify-center px-0",
                  sectionPath === href && activeStyle,
                )}
                href={href}
                aria-label={label}
                aria-current={sectionPath === href ? "page" : undefined}
                onNavigate={(event) => { if (!onNavigate(href)) event.preventDefault(); }}
              >
                <Icon size={17} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
                {!compact && <span>{label}</span>}
              </Link>
            );
            return (
              <li key={href}>
                {compact ? (
                  <Tooltip>
                    <TooltipTrigger render={link} />
                    <TooltipContent side="right" className="dashboard-night">{label}</TooltipContent>
                  </Tooltip>
                ) : link}
              </li>
            );
          })}
        </ul>
      )}
      <div className={cn("mt-auto shrink-0 border-t border-border px-3 pt-2 pb-3", compact && "px-2.5")}>
        <ul aria-label="Menu umum" className="flex flex-col gap-1">
          {generalLinks.map(({ href, label, icon: Icon }) => {
            const link = (
              <Link
                className={cn(linkStyle, compact && "justify-center px-0", sectionPath === href && activeStyle)}
                href={href}
                aria-label={label}
                aria-current={sectionPath === href ? "page" : undefined}
                onNavigate={(event) => { if (!onNavigate(href)) event.preventDefault(); }}
              >
                <Icon size={17} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
                {!compact && <span>{label}</span>}
              </Link>
            );
            return (
              <li key={href}>
                {compact ? (
                  <Tooltip>
                    <TooltipTrigger render={link} />
                    <TooltipContent side="right" className="dashboard-night">{label}</TooltipContent>
                  </Tooltip>
                ) : link}
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
