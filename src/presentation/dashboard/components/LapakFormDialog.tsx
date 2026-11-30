"use client";

import type { ComponentProps, ReactNode } from "react";
import { X } from "lucide-react";
import { DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/src/components/ui/dialog";
import { cn } from "@/src/lib/utils";

/** Shared charcoal dialog surface for Lapak forms; the caller owns form state. */
export default function LapakFormDialog({ title, description, className, children, ...props }: Omit<ComponentProps<typeof DialogContent>, "title" | "showCloseButton"> & {
  title: string;
  description?: ReactNode;
}) {
  return (
    <DialogContent {...props} className={cn("dashboard-night dashboard-charcoal-overlay lapak-form-dialog", className)} showCloseButton={false}>
      <div className="lapak-form-dialog-head">
        <DialogTitle>{title}</DialogTitle>
        <DialogClose render={<button className="lapak-form-dialog-close" type="button" aria-label="Tutup" />}>
          <X size={18} aria-hidden="true" />
        </DialogClose>
      </div>
      {description && <DialogDescription>{description}</DialogDescription>}
      {children}
    </DialogContent>
  );
}
