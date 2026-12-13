"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Search, X } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/src/components/ui/dialog";
import { Input } from "@/src/components/ui/input";
import type { BusinessState } from "@/src/domain/business-state";
import type { Module } from "@/src/domain/dashboard";
import { searchBusiness } from "@/src/domain/global-search";
import { moduleLabels } from "../workspace-navigation";
import type { NavigateTarget } from "./dashboard-navigation-context";

/** Search the active account only while the dialog is open. */
export function GlobalSearch({
  business,
  navigateTo,
  drawerOpen,
  activeModule,
}: {
  business: BusinessState;
  navigateTo: NavigateTarget;
  drawerOpen: boolean;
  activeModule?: Module;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const results = useMemo(
    () => (open ? searchBusiness(business, query, 18, activeModule) : []),
    [open, business, query, activeModule],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        drawerOpen ||
        event.defaultPrevented ||
        !(event.metaKey || event.ctrlKey) ||
        event.key.toLowerCase() !== "k"
      )
        return;
      event.preventDefault();
      if (open) {
        input.current?.focus();
        return;
      }
      previousFocus.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      setQuery("");
      setOpen(true);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen, open]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          previousFocus.current = trigger.current;
          setQuery("");
        }
        setOpen(next);
      }}
    >
      <DialogTrigger
        render={
          <Button
            ref={trigger}
            type="button"
            variant="ghost"
            className="size-11 rounded-full text-muted-foreground lg:h-10 lg:w-[min(34vw,23rem)] lg:justify-start lg:bg-dashboard-canvas lg:px-3.5"
          />
        }
        aria-label="Cari"
        aria-keyshortcuts="Control+K Meta+K"
      >
        <Search data-icon="inline-start" />
        <span className="hidden lg:inline">Cari data bisnis…</span>
        <kbd className="ml-auto hidden rounded-full bg-muted px-2 font-mono text-xs text-muted-foreground lg:inline">
          ⌘ K
        </kbd>
      </DialogTrigger>
      <DialogContent
        className="dashboard-night max-h-[min(80dvh,38rem)] grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden p-0 shadow-lg sm:max-w-xl"
        initialFocus={input}
        finalFocus={() =>
          previousFocus.current?.isConnected
            ? previousFocus.current
            : trigger.current
        }
        showCloseButton={false}
      >
        <div className="flex min-w-0 items-center gap-2 border-b border-border p-3 sm:gap-3 sm:p-4">
          <DialogTitle className="sr-only">Pencarian global</DialogTitle>
          <DialogDescription className="sr-only">
            Cari invoice, produk, restoran, supplier, batch, pembayaran, dan
            transaksi.
          </DialogDescription>
          <Input
            ref={input}
            type="search"
            value={query}
            className="h-11"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Cari invoice, batch, produk…"
            aria-label="Cari data bisnis"
          />
          <DialogClose
            render={
              <Button
                variant="ghost"
                size="icon"
                className="size-11"
                type="button"
                aria-label="Tutup pencarian"
              />
            }
          >
            <X />
          </DialogClose>
        </div>
        <div className="min-h-0 overflow-y-auto p-3 sm:p-4">
          <p className="px-2 py-2 text-sm text-muted-foreground" role="status">
            {!query.trim()
              ? "Cari invoice, produk, restoran, supplier, batch, pembayaran, dan transaksi."
              : results.length
                ? `${results.length} hasil teratas`
                : "Tidak ada hasil. Coba kata kunci atau nomor transaksi lain."}
          </p>
          {results.length > 0 && (
            <ul className="flex flex-col gap-1">
              {results.map((result, index) => (
                <li key={`${result.kind}-${result.title}-${index}`}>
                  <button
                    type="button"
                    className="flex min-h-11 w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                    onClick={() => {
                      if (
                        navigateTo(
                          result.module,
                          result.page,
                          false,
                          result.invoiceId,
                          result.batchId,
                        )
                      )
                        setOpen(false);
                    }}
                  >
                    <Search
                      size={16}
                      aria-hidden="true"
                      className="shrink-0 text-primary"
                    />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5 wrap-anywhere">
                      <small className="text-xs text-muted-foreground">
                        {result.kind} · {moduleLabels[result.module]}
                      </small>
                      <strong className="text-sm font-semibold">
                        {result.title}
                      </strong>
                      <span className="text-xs text-muted-foreground">
                        {result.detail || result.page}
                      </span>
                    </span>
                    <ArrowUpRight
                      size={16}
                      aria-hidden="true"
                      className="shrink-0 text-muted-foreground"
                    />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
