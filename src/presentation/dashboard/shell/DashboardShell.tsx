"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/src/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/src/components/ui/tooltip";
import { cn } from "@/src/lib/utils";
import { useDashboardSession } from "../session/DashboardSession";
import {
  confirmDiscardChanges,
  createPopStateGuard,
  hasUnsavedChanges,
  installHistoryIndexTracking,
} from "../unsaved-changes";
import {
  dashboardLocationFromPath,
  dashboardPathForTarget,
} from "../workspace-routing";
import { AccountMenu } from "./AccountMenu";
import { Brand } from "./Brand";
import { DashboardNavigation } from "./DashboardNavigation";
import {
  DashboardNavigationContext,
  type DashboardIntent,
  type NavigateTarget,
} from "./dashboard-navigation-context";
import { GlobalSearch } from "./GlobalSearch";
import { ThemeToggle } from "./ThemeToggle";

type Toast = { message: string; tone: "success" | "error" | "info" };

const themeSubscribe = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  window.addEventListener("megaseafood-theme-change", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("megaseafood-theme-change", onChange);
  };
};
const themeSnapshot = () => window.localStorage.getItem("megaseafood-theme") ?? "dark";
const themeServerSnapshot = () => "dark";

/** Share chrome and guarded navigation without selecting or importing feature screens. */
export default function DashboardShell({ children }: { children: ReactNode }) {
  const { state, storageError, retryStorage } = useDashboardSession();
  const pathname = usePathname();
  const router = useRouter();
  const location = dashboardLocationFromPath(pathname);
  const sectionPath = location
    ? dashboardPathForTarget(location.module, location.page ?? undefined)
    : undefined;
  const canonicalPath = location
    ? dashboardPathForTarget(
        location.module,
        location.page ?? undefined,
        location.invoiceId,
        location.batchId,
      )
    : pathname;
  const historyIndexRef = useRef<number | undefined>(undefined);
  const activeModule = location?.module;
  const [compact, setCompact] = useState(false);
  const activeWorkspaceModule =
    activeModule === "lapak" || activeModule === "resto" || activeModule === "online"
      ? activeModule
      : undefined;
  const [lastWorkspaceModule, setLastWorkspaceModule] = useState<"lapak" | "resto" | "online">(
    activeModule === "resto" || activeModule === "online" ? activeModule : "lapak",
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const theme = useSyncExternalStore(themeSubscribe, themeSnapshot, themeServerSnapshot);
  const lightMode = theme === "light";
  useEffect(() => {
    document.documentElement.dataset.dashboardTheme = lightMode ? "light" : "dark";
  }, [lightMode]);
  const setLightMode = (value: boolean) => {
    const theme = value ? "light" : "dark";
    window.localStorage.setItem("megaseafood-theme", theme);
    document.documentElement.dataset.dashboardTheme = theme;
    window.dispatchEvent(new Event("megaseafood-theme-change"));
  };
  const [intent, setIntent] = useState<DashboardIntent | null>(null);
  const [visited, setVisited] = useState({
    path: canonicalPath,
    revisions: new Map<string, number>(),
  });
  // Next.js can retain previous routes offscreen; the legacy editor expects a fresh mount on return.
  if (visited.path !== canonicalPath) {
    const revisions = new Map(visited.revisions);
    revisions.set(visited.path, (revisions.get(visited.path) ?? 0) + 1);
    setVisited({ path: canonicalPath, revisions });
    if (intent && intent.path !== canonicalPath) setIntent(null);
  }
  const contentPane = useRef<HTMLDivElement>(null);
  const requestId = useRef(0);
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const collapseLabel = compact ? "Perluas sidebar" : "Padatkan sidebar";

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => {
      if (desktop.matches) setDrawerOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  useLayoutEffect(
    () => installHistoryIndexTracking((index) => { historyIndexRef.current = index; }),
    [],
  );

  useLayoutEffect(() => {
    if (contentPane.current) contentPane.current.scrollTop = 0;
  }, [canonicalPath]);

  useEffect(() => {
    const handlePopState = createPopStateGuard({
      getCurrentIndex: () => historyIndexRef.current,
      setCurrentIndex: (index) => { historyIndexRef.current = index; },
      confirmDiscard: confirmDiscardChanges,
      historyGo: (delta) => window.history.go(delta),
    });
    // Capture runs before Next's App Router listener, so a rejected traversal
    // never unmounts the dirty editor; the compensating traversal restores the
    // original entry without replacing anything in the history stack.
    window.addEventListener("popstate", handlePopState, true);
    return () => window.removeEventListener("popstate", handlePopState, true);
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const acceptNavigation = (destination: string, skipUnsavedCheck = false) => {
    const dirty = hasUnsavedChanges();
    if (!skipUnsavedCheck && dirty && !confirmDiscardChanges()) return false;
    if (dirty && destination === canonicalPath) {
      setVisited((current) => {
        const revisions = new Map(current.revisions);
        revisions.set(canonicalPath, (revisions.get(canonicalPath) ?? 0) + 1);
        return { ...current, revisions };
      });
    }
    const nextLocation = dashboardLocationFromPath(destination);
    if (nextLocation?.module === "lapak" || nextLocation?.module === "resto" || nextLocation?.module === "online") {
      setLastWorkspaceModule(nextLocation.module);
    }
    setIntent(null);
    setDrawerOpen(false);
    return true;
  };

  const navigateTo: NavigateTarget = (
    module,
    page,
    openForm,
    invoiceId,
    batchId,
    formPage,
    skipUnsavedCheck,
  ) => {
    const path = dashboardPathForTarget(module, page, invoiceId, batchId);
    if (!acceptNavigation(path, skipUnsavedCheck)) return false;
    if (openForm)
      setIntent({
        path,
        id: ++requestId.current,
        action: "open-form",
        formPage,
      });
    if (path !== pathname) router.push(path);
    return true;
  };

  const consumeIntent = useCallback((id: number) => {
    setIntent((current) => (current?.id === id ? null : current));
  }, []);

  const notify = (message: string, tone: Toast["tone"] = "info") => {
    window.clearTimeout(toastTimer.current);
    setToast({ message, tone });
    toastTimer.current = window.setTimeout(
      () => setToast(null),
      tone === "error" ? 7000 : 2800,
    );
  };

  const navProps = {
    module: location?.module,
    workspaceModule: activeWorkspaceModule ?? lastWorkspaceModule,
    sectionPath,
    onNavigate: acceptNavigation,
  };

  return (
    <DashboardNavigationContext.Provider
      value={{
        navigateTo,
        acceptNavigation,
        intent,
        consumeIntent,
        notify,
        pageRevisions: visited.revisions,
      }}
    >
      <TooltipProvider delay={200}>
        <div className={cn("dashboard-night dashboard-app flex min-h-dvh w-full bg-dashboard-canvas text-foreground print:block print:bg-white", lightMode && "dashboard-light")}>
          <a
            href="#dashboard-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-(--ui-overlay-layer) focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:text-primary focus:outline-2 focus:outline-ring print:hidden"
          >
            Lewati ke konten utama
          </a>
          <aside
            className={cn(
              "dashboard-sidebar sticky hidden shrink-0 flex-col bg-background lg:flex print:hidden",
              compact ? "w-16" : "w-56 xl:w-60",
            )}
          >
            <div
              className={cn(
                "flex shrink-0 items-center",
                compact
                  ? "flex-col gap-2 py-3"
                  : "h-[4.25rem] justify-between gap-2 px-4",
              )}
            >
              <Brand compact={compact} />
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={collapseLabel}
                      onClick={() => setCompact((current) => !current)}
                    />
                  }
                >
                  {compact ? <PanelLeftOpen /> : <PanelLeftClose />}
                </TooltipTrigger>
                <TooltipContent side="right" className="dashboard-night">
                  {collapseLabel}
                </TooltipContent>
              </Tooltip>
            </div>
            <DashboardNavigation {...navProps} compact={compact} />
          </aside>
          <div className="dashboard-column flex min-w-0 flex-1 flex-col">
            <header className="dashboard-utility-bar z-20 flex h-14 shrink-0 items-center gap-1 bg-background px-2 lg:h-16 lg:gap-2 lg:px-4 print:hidden">
              <div className="flex min-w-0 items-center gap-1 lg:hidden">
                <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
                  <SheetTrigger
                    render={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-11"
                        aria-label="Buka menu navigasi"
                      />
                    }
                  >
                    <Menu />
                  </SheetTrigger>
                  <SheetContent
                    side="left"
                    className="dashboard-night dashboard-drawer w-[min(19rem,calc(100%-2rem))] gap-0 motion-reduce:transition-none"
                    showCloseButton={false}
                  >
                    <SheetTitle className="sr-only">Menu dashboard</SheetTitle>
                    <SheetDescription className="sr-only">
                      Pilih workspace atau halaman.
                    </SheetDescription>
                    <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-3">
                      <Brand />
                      <SheetClose
                        render={
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-11"
                            aria-label="Tutup menu navigasi"
                          />
                        }
                      >
                        <X />
                      </SheetClose>
                    </div>
                    <DashboardNavigation {...navProps} />
                  </SheetContent>
                </Sheet>
                <Brand />
              </div>
              <GlobalSearch
                business={state}
                navigateTo={navigateTo}
                drawerOpen={drawerOpen}
                activeModule={activeWorkspaceModule}
              />
              <div className="ml-auto flex shrink-0 items-center gap-1 lg:gap-2">
                <ThemeToggle lightMode={lightMode} onChange={setLightMode} />
                <AccountMenu />
              </div>
            </header>
            <div
              ref={contentPane}
              className={cn(
                "dashboard-content-pane min-w-0 flex-1",
                location?.module !== "lapak" && location?.page !== "Dashboard" && "dashboard-workspace-canvas",
                (location?.module === "resto" ||
                  location?.module === "online" ||
                  (location?.module === "overview" && location.page === "Pengaturan")) &&
                  "dashboard-resto-canvas",
              )}
            >
              <main
                id="dashboard-content"
                tabIndex={-1}
                className="dashboard-main-content main-content mx-auto max-w-[90rem] px-3 py-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring md:px-5 lg:py-5 print:max-w-none print:p-0"
              >
                {storageError && (
                  <div className="storage-error print:hidden" role="alert">
                    <div>
                      <strong>Perhatian: penyimpanan data bermasalah</strong>
                      <p>{storageError}</p>
                    </div>
                    <Button variant="outline" type="button" onClick={retryStorage}>
                      Periksa ulang data
                    </Button>
                  </div>
                )}
                {children}
              </main>
            </div>
          </div>
          {toast && (
            <div
              className={cn("toast print:hidden", `toast-${toast.tone}`)}
              role={toast.tone === "error" ? "alert" : "status"}
            >
              <span className="toast-check" aria-hidden="true">
                {toast.tone === "error"
                  ? "!"
                  : toast.tone === "success"
                    ? "✓"
                    : "i"}
              </span>
              {toast.message}
            </div>
          )}
        </div>
      </TooltipProvider>
    </DashboardNavigationContext.Provider>
  );
}
