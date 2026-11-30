import { Suspense, type ReactNode } from "react";
import AuthGate from "@/src/presentation/auth/AuthGate";
import { DashboardSessionBoundary } from "@/src/presentation/dashboard/session/DashboardSession";
import DashboardShell from "@/src/presentation/dashboard/shell/DashboardShell";

/** Keep the authenticated session and chrome mounted across dashboard routes. */
export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGate>
      <DashboardSessionBoundary>
        {/* The catch-all pathname can be runtime-only with Cache Components. */}
        <Suspense
          fallback={
            <main className="auth-page">
              <p className="auth-loading">Memuat dashboard...</p>
            </main>
          }
        >
          <DashboardShell>{children}</DashboardShell>
        </Suspense>
      </DashboardSessionBoundary>
    </AuthGate>
  );
}
