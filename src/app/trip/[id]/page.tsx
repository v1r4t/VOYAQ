"use client";

import { useParams, useRouter } from "next/navigation";
import { useSquad } from "@/shared/providers/SquadContext";
import { TripView } from "@/features/trip/components/TripView";

export default function TripPage() {
  const params = useParams();
  const router = useRouter();
  const { getSquad, loading } = useSquad();

  const id = params.id as string;
  const squad = getSquad(id);

  if (!squad) {
    if (loading) {
      return (
        <div
          role="status"
          aria-label="Loading trip"
          className="min-h-screen flex items-center justify-center p-4"
        >
          <div className="brut-card w-full max-w-md text-center space-y-3">
            <div className="h-5 w-2/3 bg-surface-alt rounded animate-pulse mx-auto" />
            <div className="h-4 w-1/2 bg-surface-alt rounded animate-pulse mx-auto" />
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="brut-card w-full max-w-md text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-ink">
            Trip not found
          </h1>
          <p className="font-heading text-sm text-ink-muted">
            It may have been deleted, or you may not be a member anymore.
          </p>
          <button
            onClick={() => router.push("/dashboard")}
            className="brut-btn text-sm min-h-[44px]"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <TripView
      squad={squad}
      onBack={() => router.push("/dashboard")}
    />
  );
}
