"use client";

import { Suspense } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSquad } from "@/shared/providers/SquadContext";
import { DestinationHub } from "@/features/destination/components/DestinationHub";
import { DestinationBackground } from "@/features/destination/components/backgrounds/DestinationBackground";

function HubSkeleton() {
  return (
    <div role="status" aria-label="Loading destination hub" className="max-w-4xl mx-auto px-4 py-8 space-y-4">
      <div className="h-8 w-1/3 bg-ink/10 rounded-bruted animate-pulse" />
      <div className="h-10 w-full bg-ink/10 rounded-bruted animate-pulse" />
      <div className="h-48 w-full bg-ink/10 rounded-bruted animate-pulse" />
    </div>
  );
}

export default function DestinationHubPage() {
  const params = useParams();
  const router = useRouter();
  const { getSquad, loading } = useSquad();

  const id = params.id as string;
  const squad = getSquad(id);

  if (!squad) {
    if (loading) return <HubSkeleton />;

    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="brut-card w-full max-w-md text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-ink">
            Squad not found
          </h1>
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

  if (!squad.lockedDestination) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="brut-card w-full max-w-md text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-ink">No Destination Set</h1>
          <p className="font-heading text-sm text-ink-muted">
            Lock a destination in the workspace before exploring the hub.
          </p>
          <button onClick={() => router.push(`/workspace/${squad.id}`)} className="brut-btn text-sm min-h-[44px]">
            Go to Workspace
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative">
      <DestinationBackground destinationName={squad.lockedDestination} />
      <main className="max-w-4xl mx-auto px-4 py-8 relative z-10">
        <Suspense fallback={<HubSkeleton />}>
          <DestinationHub
            squad={squad}
            onBack={() => router.push(`/trip/${squad.id}`)}
          />
        </Suspense>
      </main>
    </div>
  );
}
