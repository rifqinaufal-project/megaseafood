/** Use the existing wave mark and wordmark throughout the dashboard chrome. */
export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5" aria-label="megaseafood">
      <span
        className="grid size-8 shrink-0 place-items-center rounded-lg bg-foreground text-background"
        aria-hidden="true"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        >
          <path d="M3 9c3-3 6 3 9 0s6 3 9 0" />
          <path d="M3 15c3-3 6 3 9 0s6 3 9 0" />
        </svg>
      </span>
      {!compact && (
        <strong className="truncate text-sm tracking-tight sm:text-base">
          megaseafood
        </strong>
      )}
    </div>
  );
}
