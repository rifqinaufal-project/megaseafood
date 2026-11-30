import type { ReactNode } from "react";
import { Search } from "lucide-react";
import { cn } from "@/src/lib/utils";

type Column = { label: string; className?: string };

/** Shared table chrome; each feature owns its rows, groups, and actions. */
export function LapakDataTable({ label, columns, children, className, wrapClassName, scrollLabel }: {
  label: string;
  columns: readonly Column[];
  children: ReactNode;
  className?: string;
  wrapClassName?: string;
  scrollLabel?: string;
}) {
  return (
    <div className={cn("table-wrap lapak-data-table-wrap", wrapClassName)} role={scrollLabel ? "region" : undefined} aria-label={scrollLabel} tabIndex={scrollLabel ? 0 : undefined}>
      <table className={cn("lapak-data-table", className)} aria-label={label}>
        <thead><tr>{columns.map(({ label, className }) => <th key={label} scope="col" className={className}>{label}</th>)}</tr></thead>
        {children}
      </table>
    </div>
  );
}

export function LapakTableToolbar({ search, onSearch, searchLabel, placeholder, children }: {
  search: string;
  onSearch: (value: string) => void;
  searchLabel: string;
  placeholder: string;
  children: ReactNode;
}) {
  return (
    <div className="lapak-table-toolbar">
      <label className="table-search lapak-table-search">
        <Search size={16} aria-hidden="true" />
        <input type="search" value={search} onChange={(event) => onSearch(event.target.value)} aria-label={searchLabel} placeholder={placeholder} />
      </label>
      <div className="lapak-table-controls">{children}</div>
    </div>
  );
}
