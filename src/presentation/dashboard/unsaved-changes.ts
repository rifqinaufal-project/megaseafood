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

/** Restore the route after a rejected browser traversal before Next handles it. */
export function restoreAfterRejectedPopState(
  event: Pick<PopStateEvent, "stopImmediatePropagation">,
  currentPath: string,
  router: { replace: (path: string) => void },
) {
  event.stopImmediatePropagation();
  router.replace(currentPath);
}
