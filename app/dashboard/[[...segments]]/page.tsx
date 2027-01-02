import { Suspense } from "react";
import { io } from "next/cache";
import LegacyDashboardPage, { DevidenDashboardPage } from "@/src/presentation/dashboard/LegacyDashboardPage";
import { businessDate } from "@/src/domain/business-integrity";
import { notFound, redirect } from "next/navigation";
import { resolveDashboardRouteParams } from "@/src/presentation/dashboard/workspace-routing";

/** Resolve canonical routes and aliases while feature routes are still being migrated. */
export default async function DashboardRoute({
  params,
}: {
  params: Promise<{ segments?: string[] }>;
}) {
  const route = resolveDashboardRouteParams((await params).segments);
  if (!route) notFound();
  if (!route.isCanonical) redirect(route.canonicalPath);

  if (route.location.module === "overview" && route.location.page === "Deviden") {
    return (
      <Suspense fallback={<p role="status">Memuat Deviden…</p>}>
        <DevidenRoute />
      </Suspense>
    );
  }

  return <LegacyDashboardPage location={route.location} path={route.canonicalPath} />;
}

/** Read the current WIB date outside the prerendered dashboard shell. */
async function DevidenRoute() {
  await io();
  return <DevidenDashboardPage asOfDate={businessDate()} />;
}
