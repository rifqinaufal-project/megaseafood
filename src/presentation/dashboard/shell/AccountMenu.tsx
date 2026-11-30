"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/src/components/ui/dropdown-menu";
import { useAuth } from "@/src/presentation/auth/use-auth";
import { confirmDiscardChanges } from "../unsaved-changes";

/** Expose the active account and preserve the draft guard when signing out. */
export function AccountMenu() {
  const { snapshot, logout } = useAuth();
  const [open, setOpen] = useState(false);
  if (snapshot.status !== "authenticated") return null;
  const { username } = snapshot;

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            className="size-11 rounded-full p-0"
          />
        }
        aria-label={`Menu akun ${username}`}
      >
        <span
          aria-hidden="true"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
        >
          {username.slice(0, 2).toUpperCase()}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="dashboard-night w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-2 py-2">
            Masuk sebagai{" "}
            <strong className="mt-1 block wrap-anywhere text-sm text-foreground">
              {username}
            </strong>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            closeOnClick={false}
            className="min-h-11 px-2 lg:min-h-9"
            onClick={() => {
              if (!confirmDiscardChanges()) return;
              setOpen(false);
              void logout();
            }}
          >
            <LogOut /> Keluar
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
