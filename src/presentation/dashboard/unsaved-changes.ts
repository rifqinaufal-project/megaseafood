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
