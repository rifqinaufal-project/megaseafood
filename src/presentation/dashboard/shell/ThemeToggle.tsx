"use client";

import { Moon, Sun } from "lucide-react";
import { cn } from "@/src/lib/utils";

export function ThemeToggle({
  lightMode,
  onChange,
}: {
  lightMode: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={lightMode}
      aria-label={lightMode ? "Matikan light mode" : "Aktifkan light mode"}
      className={cn("theme-toggle", lightMode && "is-light")}
      onClick={() => onChange(!lightMode)}
    >
      <span className="theme-toggle-thumb" aria-hidden="true" />
      <span className={cn("theme-toggle-icon theme-toggle-sun", lightMode && "is-active")}>
        <Sun size={18} strokeWidth={2.1} />
      </span>
      <span className={cn("theme-toggle-icon theme-toggle-moon", !lightMode && "is-active")}>
        <Moon size={18} strokeWidth={2.1} />
      </span>
    </button>
  );
}
