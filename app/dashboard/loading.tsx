import { Skeleton } from "@/src/components/ui/skeleton";

/** Replace route content while the persistent dashboard layout stays interactive. */
export default function DashboardLoading() {
  return (
    <div className="flex flex-col gap-6" role="status" aria-busy="true">
      <span className="sr-only">Memuat halaman dashboard...</span>
      <Skeleton className="h-9 w-48 motion-reduce:animate-none" />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} className="h-28 motion-reduce:animate-none" />
        ))}
      </div>
      <Skeleton className="h-48 motion-reduce:animate-none" />
    </div>
  );
}
