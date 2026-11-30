import { DashboardLink } from "@/src/presentation/dashboard/shell/DashboardLink";
import { dashboardHomePath } from "@/src/presentation/dashboard/workspace-routing";

export default function DashboardNotFound() {
  return (
    <section className="flex max-w-lg flex-col items-start gap-3 rounded-xl border border-border bg-background p-5">
      <p className="text-xs font-semibold text-muted-foreground">
        Dashboard · 404
      </p>
      <h1 className="text-2xl tracking-tight">Halaman tidak ditemukan</h1>
      <p className="text-sm text-muted-foreground">
        URL dashboard yang kamu buka tidak tersedia.
      </p>
      <DashboardLink
        className="inline-flex min-h-11 items-center rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        href={dashboardHomePath}
      >
        Kembali ke dashboard
      </DashboardLink>
    </section>
  );
}
