"use client";

import { createContext, useContext } from "react";
import type { Module } from "@/src/domain/dashboard";

export type NavigateTarget = (
  module: Module,
  page: string,
  openForm?: boolean,
  invoiceId?: string,
  batchId?: string,
  formPage?: string,
  skipUnsavedCheck?: boolean,
) => boolean;

export type DashboardIntent = {
  id: number;
  path: string;
  action: "open-form";
  formPage?: string;
};

type DashboardNavigationState = {
  /** Reset legacy editor state if the router restores a previously visited page. */
  pageRevisions: ReadonlyMap<string, number>;
  navigateTo: NavigateTarget;
  acceptNavigation: (destination: string) => boolean;
  intent: DashboardIntent | null;
  consumeIntent: (id: number) => void;
  notify: (message: string, tone?: "success" | "error" | "info") => void;
};

export const DashboardNavigationContext =
  createContext<DashboardNavigationState | null>(null);

/** Access the shared guard, legacy form intent, and notifications. */
export function useDashboardNavigation() {
  const navigation = useContext(DashboardNavigationContext);
  if (!navigation) throw new Error("DashboardShell is missing");
  return navigation;
}
