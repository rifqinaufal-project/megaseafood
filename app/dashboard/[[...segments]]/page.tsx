import LegacyDashboardPage from "@/src/presentation/dashboard/LegacyDashboardPage";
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

  return (
    <LegacyDashboardPage location={route.location} path={route.canonicalPath} />
  );
}
