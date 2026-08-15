import { Suspense } from "react";
import { DashboardView } from "@/features/dashboard/components/DashboardView";

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div
          role="status"
          aria-label="Loading dashboard"
          className="min-h-[60vh] space-y-4 p-6"
        >
          <div className="h-8 w-48 bg-surface-alt rounded animate-pulse" />
          <div className="h-4 w-64 bg-surface-alt rounded animate-pulse" />
          <div className="h-40 w-full bg-surface-alt rounded animate-pulse" />
        </div>
      }
    >
      <DashboardView />
    </Suspense>
  );
}
