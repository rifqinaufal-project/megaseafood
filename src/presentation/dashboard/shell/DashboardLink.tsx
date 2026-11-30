"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { useDashboardNavigation } from "./dashboard-navigation-context";

/** Keep native link affordances while guarding same-tab dashboard navigation. */
export function DashboardLink(
  props: Omit<ComponentProps<typeof Link>, "onNavigate" | "href"> & {
    href: string;
  },
) {
  const { acceptNavigation } = useDashboardNavigation();
  return (
    <Link
      {...props}
      onNavigate={(event) => {
        if (!acceptNavigation(props.href)) event.preventDefault();
      }}
    />
  );
}
