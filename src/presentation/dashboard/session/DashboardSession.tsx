"use client";

import { createContext, useContext, type ReactNode } from "react";
import { Button } from "@/src/components/ui/button";
import { useAuth } from "@/src/presentation/auth/use-auth";
import { useLocalBusiness } from "../use-local-business";

const SessionContext = createContext<ReturnType<
  typeof useLocalBusiness
> | null>(null);

/** Access business data and commands from the dashboard's single subscription. */
export function useDashboardSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("DashboardSessionProvider is missing");
  return session;
}

/** Mount a fresh business session if the authenticated account changes. */
export function DashboardSessionBoundary({
  children,
}: {
  children: ReactNode;
}) {
  const { snapshot } = useAuth();
  if (snapshot.status !== "authenticated") return null;
  return (
    <DashboardSessionProvider key={snapshot.username}>
      {children}
    </DashboardSessionProvider>
  );
}

/** Gate the dashboard on business readiness without conflating it with route loading. */
function DashboardSessionProvider({ children }: { children: ReactNode }) {
  const session = useLocalBusiness();
  if (session.status === "ready") {
    return (
      <SessionContext.Provider value={session}>
        {children}
      </SessionContext.Provider>
    );
  }

  return (
    <main className="auth-page" aria-busy={session.status === "loading"}>
      {session.status === "failed" ? (
        <section className="auth-card" role="alert">
          <h1>Data belum bisa dimuat</h1>
          <p className="auth-lead">{session.loadError}</p>
          <Button size="lg" type="button" onClick={session.retryStorage}>
            Coba lagi
          </Button>
        </section>
      ) : (
        <p className="auth-loading" role="status">
          Memuat data bisnis...
        </p>
      )}
    </main>
  );
}
