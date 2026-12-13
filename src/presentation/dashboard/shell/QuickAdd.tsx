"use client";

import { useState } from "react";
import { cn } from "@/src/lib/utils";
import { Boxes, ChevronRight, CreditCard, FileText, Plus, X } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/src/components/ui/dialog";
import { useDashboardNavigation } from "./dashboard-navigation-context";

const quickOptions = [
  {
    module: "lapak",
    page: "Batch",
    icon: Boxes,
    title: "Batch Lapak",
    description: "Buat batch baru dan mulai siklus Lapak.",
  },
  {
    module: "resto",
    page: "Invoice",
    icon: FileText,
    title: "Invoice Resto",
    description: "Catat penjualan restoran dengan katalog bersama.",
  },
  {
    module: "online",
    page: "Invoice",
    icon: FileText,
    title: "Pesanan Online",
    description: "Catat pesanan online dengan validasi stok.",
  },
  {
    module: "resto",
    page: "Pengeluaran",
    icon: CreditCard,
    title: "Pengeluaran",
    description: "Catat biaya operasional Resto.",
  },
] as const;

/** Open one of the existing quick-create forms through guarded navigation. */
export function QuickAdd({ compact = false }: { compact?: boolean }) {
  const { navigateTo } = useDashboardNavigation();
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            aria-label="Catat transaksi"
            className={cn(
              compact
                ? "w-full justify-start rounded-md bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground lg:min-h-9 lg:w-full lg:px-3"
                : "size-11 rounded-full bg-foreground text-background hover:bg-foreground/85 lg:h-10 lg:w-auto lg:px-4",
            )}
            type="button"
          />
        }
      >
        <Plus data-icon="inline-start" />
        <span className={compact ? "sr-only" : ""}>Catat transaksi</span>
      </DialogTrigger>
      <DialogContent className="dashboard-night shadow-lg sm:max-w-md" showCloseButton={false}>
        <DialogHeader className="pr-11">
          <DialogTitle>Catat transaksi baru</DialogTitle>
          <DialogDescription>
            Pilih jenis catatan. Form input akan langsung dibuka.
          </DialogDescription>
        </DialogHeader>
        <DialogClose
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute top-2 right-2 size-11"
              aria-label="Tutup aksi cepat"
            />
          }
        >
          <X />
        </DialogClose>
        <ul className="flex flex-col gap-2">
          {quickOptions.map(
            ({ module, page, icon: Icon, title, description }) => (
              <li key={page}>
                <button
                  className="flex w-full items-center gap-3 rounded-lg border border-border p-3 text-left hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                  type="button"
                  onClick={() => {
                    if (navigateTo(module, page, true)) setOpen(false);
                  }}
                >
                  <Icon
                    size={18}
                    aria-hidden="true"
                    className="shrink-0 text-primary"
                  />
                  <span className="flex flex-1 flex-col gap-0.5">
                    <strong className="font-semibold">{title}</strong>
                    <small className="text-xs text-muted-foreground">
                      {description}
                    </small>
                  </span>
                  <ChevronRight
                    size={16}
                    aria-hidden="true"
                    className="shrink-0 text-primary"
                  />
                </button>
              </li>
            ),
          )}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
