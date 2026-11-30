"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createBusinessCommands } from "@/src/application/use-cases/business-commands";
import { authStore, getAuthUsername } from "@/src/presentation/auth/use-auth";
import { browserApi } from "@/src/infrastructure/client/api";
import { createRemoteBusinessStore } from "@/src/infrastructure/repositories/remote-business-store";

/** Mount once per authenticated dashboard session so accounts never share a snapshot. */
export function useLocalBusiness() {
  const [store] = useState(() =>
    createRemoteBusinessStore(browserApi, {
      onUnauthorized: () => authStore.expire(),
    }),
  );
  const snapshot = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  );

  useEffect(() => {
    void store.load();
    const syncWhenVisible = () => {
      if (document.visibilityState === "visible") void store.checkForUpdates();
    };
    const interval = window.setInterval(syncWhenVisible, 5_000);
    window.addEventListener("focus", syncWhenVisible);
    document.addEventListener("visibilitychange", syncWhenVisible);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", syncWhenVisible);
      document.removeEventListener("visibilitychange", syncWhenVisible);
      store.reset();
    };
  }, [store]);

  return {
    state: snapshot.state,
    accountUsers: snapshot.accountUsers,
    status: snapshot.status,
    loadError: snapshot.loadError,
    storageError: snapshot.storageError,
    hydrated: snapshot.status === "ready",
    retryStorage: store.reload,
    actions: createBusinessCommands(
      store.update,
      () => store.getSnapshot().state,
      getAuthUsername,
    ),
  };
}
