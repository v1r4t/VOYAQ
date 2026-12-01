"use client";

import { Suspense } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSquad } from "@/shared/providers/SquadContext";
import { WorkspaceView } from "@/features/workspace/components/WorkspaceView";

function WorkspaceSkeleton() {
  return (
    <div role="status" aria-label="Loading workspace" className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div className="h-8 w-1/3 bg-ink/10 rounded-bruted animate-pulse" />
      <div className="h-12 w-full bg-ink/10 rounded-bruted animate-pulse" />
      <div className="h-48 w-full bg-ink/10 rounded-bruted animate-pulse" />
    </div>
  );
}

export default function WorkspacePage() {
  const params = useParams();
  const router = useRouter();
  const { getSquad, updateSquad, loading } = useSquad();

  const id = params.id as string;
  const squad = getSquad(id);

  if (!squad) {
    if (loading) return <WorkspaceSkeleton />;

    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="brut-card w-full max-w-md text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-ink">
            Squad not found
          </h1>
          <p className="font-heading text-sm text-ink-muted">
            It may have been deleted, or your invite hasn&apos;t been accepted yet.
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
    <main className="max-w-4xl mx-auto px-4 py-8 min-h-screen">
      <Suspense fallback={<WorkspaceSkeleton />}>
        <WorkspaceView
          squad={squad}
          onBack={() => router.push("/dashboard")}
          onUpdate={updateSquad}
        />
      </Suspense>
    </main>
  );
}
