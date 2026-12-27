/** Ignore editors retained offscreen by the router for back/forward navigation. */
export function hasUnsavedChanges() {
  return (
    typeof document !== "undefined" &&
    Array.from(document.querySelectorAll('[data-unsaved="true"]')).some(
      (editor) => editor.getClientRects().length > 0,
    )
  );
}

export function confirmDiscardChanges() {
  return (
    !hasUnsavedChanges() ||
    window.confirm("Ada input yang belum disimpan. Tinggalkan perubahan?")
  );
}

const HISTORY_INDEX_KEY = "__megaseafood_history_index";
let activeHistoryIndexListener: ((index: number) => void) | null = null;
let historyTracking: { history: History; initialIndex: number } | null = null;

/** Add the app-owned position while preserving Next's history metadata. */
function stateWithHistoryIndex(data: unknown, index: number) {
  return {
    ...(data && typeof data === "object" ? data : {}),
    [HISTORY_INDEX_KEY]: index,
  };
}

/** Read the app-owned position stored on a same-document history entry. */
export function historyIndexFromState(state: unknown) {
  if (!state || typeof state !== "object") return undefined;
  const index = (state as Record<string, unknown>)[HISTORY_INDEX_KEY];
  return typeof index === "number" && Number.isInteger(index) ? index : undefined;
}

/** Track positions without changing Next's history state or URL behavior. */
export function installHistoryIndexTracking(onIndexChange: (index: number) => void) {
  if (typeof window === "undefined") return () => {};

  const history = window.history;
  if (!historyTracking || historyTracking.history !== history) {
    const initialIndex = historyIndexFromState(history.state) ?? 0;
    if (historyIndexFromState(history.state) === undefined) {
      history.replaceState(
        stateWithHistoryIndex(history.state, initialIndex),
        "",
        window.location.href,
      );
    }

    const originalPushState = history.pushState.bind(history);
    const originalReplaceState = history.replaceState.bind(history);
    const trackedPushState: History["pushState"] = (data, unused, url) => {
      const nextIndex =
        (historyIndexFromState(history.state) ?? initialIndex) + 1;
      originalPushState(stateWithHistoryIndex(data, nextIndex), unused, url);
      activeHistoryIndexListener?.(nextIndex);
    };
    const trackedReplaceState: History["replaceState"] = (data, unused, url) => {
      const currentIndex = historyIndexFromState(history.state) ?? initialIndex;
      originalReplaceState(stateWithHistoryIndex(data, currentIndex), unused, url);
      activeHistoryIndexListener?.(currentIndex);
    };

    history.pushState = trackedPushState;
    history.replaceState = trackedReplaceState;
    historyTracking = { history, initialIndex };
  }

  activeHistoryIndexListener = onIndexChange;
  onIndexChange(historyIndexFromState(history.state) ?? historyTracking.initialIndex);

  return () => {
    if (activeHistoryIndexListener === onIndexChange) activeHistoryIndexListener = null;
  };
}

/** Stop Next's popstate listener from processing a guarded traversal. */
function stopPopStatePropagation(
  event: Pick<PopStateEvent, "stopImmediatePropagation">,
) {
  event.stopImmediatePropagation();
}

type PopStateGuardEvent = Pick<PopStateEvent, "state" | "stopImmediatePropagation">;

/** Build the shell's browser-traversal guard with injectable history state. */
export function createPopStateGuard({
  getCurrentIndex,
  setCurrentIndex,
  confirmDiscard,
  historyGo,
}: {
  getCurrentIndex: () => number | undefined;
  setCurrentIndex: (index: number) => void;
  confirmDiscard: () => boolean;
  historyGo: (delta: number) => void;
}) {
  let restoringTraversal = false;

  return (event: PopStateGuardEvent) => {
    const targetIndex = historyIndexFromState(event.state);
    if (restoringTraversal) {
      restoringTraversal = false;
      stopPopStatePropagation(event);
      if (targetIndex !== undefined) setCurrentIndex(targetIndex);
      return;
    }
    if (confirmDiscard()) {
      if (targetIndex !== undefined) setCurrentIndex(targetIndex);
      return;
    }
    const currentIndex = getCurrentIndex();
    if (currentIndex === undefined || targetIndex === undefined) {
      stopPopStatePropagation(event);
      return;
    }
    restoringTraversal = true;
    if (!restoreAfterRejectedPopState(event, currentIndex, targetIndex, historyGo)) {
      restoringTraversal = false;
    }
  };
}

/** Return the current entry to the active position after a rejected traversal. */
export function restoreAfterRejectedPopState(
  event: Pick<PopStateEvent, "stopImmediatePropagation">,
  currentIndex: number,
  targetIndex: number,
  historyGo: (delta: number) => void,
) {
  stopPopStatePropagation(event);
  const delta = currentIndex - targetIndex;
  if (delta === 0) return false;
  historyGo(delta);
  return true;
}
