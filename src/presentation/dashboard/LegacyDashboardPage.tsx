"use client";

import { useEffect, useState } from "react";
import type { LapakPeriod } from "@/src/domain/lapak-periods";
import { DevidenDashboard } from "./DevidenDashboard";
import { LapakDashboard } from "./LapakDashboard";
import { RestoDashboardPage } from "./RestoReports";
import { RestoSettingsPage } from "./RestoSettings";
import { useDashboardSession } from "./session/DashboardSession";
import { useDashboardNavigation } from "./shell/dashboard-navigation-context";
import WorkspacePage from "./WorkspacePage";
import type { DashboardLocation } from "./workspace-routing";

/** Connect Deviden to the shared dashboard state and navigation. */
export function DevidenDashboardPage({ asOfDate }: { asOfDate: string }) {
  const { state: business, actions } = useDashboardSession();
  const { navigateTo, notify } = useDashboardNavigation();
  return <DevidenDashboard business={business} commands={actions} onNavigate={navigateTo} onNotify={notify} asOfDate={asOfDate} />;
}

/** Dispatch the still-unmigrated screens after the catch-all validates the URL. */
export default function LegacyDashboardPage({
  location,
  path,
}: {
  location: DashboardLocation;
  path: string;
}) {
  const { state: business, actions, accountUsers } = useDashboardSession();
  const { navigateTo, pageRevisions, notify } = useDashboardNavigation();
  const [lapakPeriod, setLapakPeriod] = useState<LapakPeriod>("Harian");

  if (location.module === "lapak" && location.page === "Dashboard") {
    return (
      <LapakDashboard
        business={business}
        period={lapakPeriod}
        onPeriodChange={setLapakPeriod}
        onNavigate={navigateTo}
      />
    );
  }
  if ((location.module === "resto" || location.module === "online") && location.page === "Dashboard") {
    return <RestoDashboardPage business={business} channel={location.module === "online" ? "ONLINE" : "RESTAURANT"} onNavigate={navigateTo} />;
  }
  if (location.module === "overview" && location.page === "Pengaturan") {
    return (
      <RestoSettingsPage
        business={business}
        accountUsers={accountUsers}
        commands={actions}
        onNotify={notify}
      />
    );
  }
  if (location.module === "overview" && location.page === "Pengaturan") {
    return (
      <RestoSettingsPage
        business={business}
        accountUsers={accountUsers}
        commands={actions}
        onNotify={notify}
      />
    );
  }
  return (
    <LegacyWorkspace
      key={`${path}:${pageRevisions.get(path) ?? 0}`}
      location={location}
      path={path}
    />
  );
}

/** Seed the legacy editor once per intent without remounting it on consumption. */
function LegacyWorkspace({
  location,
  path,
}: {
  location: DashboardLocation;
  path: string;
}) {
  const { state: business, actions, accountUsers } = useDashboardSession();
  const { navigateTo, notify, intent, consumeIntent } =
    useDashboardNavigation();
  const incoming = intent?.path === path ? intent : null;
  const [initialIntent, setInitialIntent] = useState(incoming);
  if (incoming && incoming.id !== initialIntent?.id) setInitialIntent(incoming);

  useEffect(() => {
    if (incoming) consumeIntent(incoming.id);
  }, [incoming, consumeIntent]);

  const workspace = (
    <WorkspacePage
      key={initialIntent?.id ?? "view"}
      module={location.module}
      page={location.page ?? ""}
      business={business}
      accountUsers={accountUsers}
      commands={actions}
      onNotify={notify}
      onNavigate={navigateTo}
      initialFormOpen={initialIntent?.action === "open-form"}
      initialInvoiceId={location.invoiceId}
      initialBatchId={location.batchId}
      initialFormPage={initialIntent?.formPage}
      initialCreateBatch={Boolean(
        initialIntent &&
          location.module === "lapak" &&
          location.page === "Batch" &&
          !location.batchId,
      )}
    />
  );
  return location.module === "lapak" ? <div className="lapak-workbench">{workspace}</div> : workspace;
}
