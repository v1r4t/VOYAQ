"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Search, UserPlus } from "lucide-react";
import { EmptyState } from "./EmptyState";
import { SquadGrid } from "./SquadGrid";
import { JoinSquadDialog } from "./JoinSquadDialog";
import { DeleteSquadConfirm } from "@/shared/components/DeleteSquadConfirm";
import { useSquad } from "@/shared/providers/SquadContext";
import { getSquadPhase } from "../lib/squad-state";
import type { Squad } from "@/types/squad";

type Filter = "all" | "active" | "ready" | "past";

const phaseOrder = {
  planning: 0,
  voting: 1,
  ready: 2,
  booked: 3,
  pending: 4,
  cancelled: 5,
} as const;

function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading dashboard" className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="h-8 w-40 bg-surface-alt rounded animate-pulse" />
        <div className="h-11 w-32 bg-surface-alt rounded-bruted animate-pulse" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="brut-card space-y-4">
            <div className="h-5 w-2/3 bg-surface-alt rounded animate-pulse" />
            <div className="h-3 w-1/3 bg-surface-alt rounded animate-pulse" />
            <div className="h-3 w-1/2 bg-surface-alt rounded animate-pulse" />
            <div className="h-10 w-full bg-surface-alt rounded animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function DashboardView() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const joinCode = searchParams.get("join");

  const { squads, loading, deleteSquad, isMe, currentUserId } = useSquad();
  const [dismissed, setDismissed] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [squadToDelete, setSquadToDelete] = useState<Squad | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    if (!joinCode) return;
    window.history.replaceState({}, "", "/dashboard");
  }, [joinCode]);

  const memberId = currentUserId ?? "me";
  const joinDialogOpen = joinOpen || (!!joinCode && !dismissed);

  const handleJoined = useCallback(
    (id: string) => router.push(`/workspace/${id}`),
    [router],
  );
  const handleJoinClose = useCallback(() => {
    setJoinOpen(false);
    setDismissed(true);
  }, []);

  const sorted = useMemo(() => {
    return [...squads].sort((a, b) => {
      const phaseA = phaseOrder[getSquadPhase(a)];
      const phaseB = phaseOrder[getSquadPhase(b)];
      if (phaseA !== phaseB) return phaseA - phaseB;
      const aTime = new Date(a.updatedAt ?? a.createdAt).getTime();
      const bTime = new Date(b.updatedAt ?? b.createdAt).getTime();
      return bTime - aTime;
    });
  }, [squads]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return sorted.filter((squad) => {
      const phase = getSquadPhase(squad);
      if (filter === "active" && phase === "cancelled") return false;
      if (filter === "ready" && phase !== "ready") return false;
      if (filter === "past" && phase !== "cancelled") return false;
      if (!needle) return true;
      return (
        squad.name.toLowerCase().includes(needle) ||
        (squad.lockedDestination ?? squad.destination ?? "")
          .toLowerCase()
          .includes(needle)
      );
    });
  }, [sorted, query, filter]);

  const activeSquads = filtered.filter(
    (squad) => getSquadPhase(squad) !== "cancelled",
  );
  const pastSquads = filtered.filter(
    (squad) => getSquadPhase(squad) === "cancelled",
  );

  const readyCount = squads.filter(
    (squad) => getSquadPhase(squad) === "ready",
  ).length;

  if (loading && squads.length === 0) {
    return <DashboardSkeleton />;
  }

  if (squads.length === 0) {
    return (
      <>
        <EmptyState onJoin={() => setJoinOpen(true)} />
        {joinDialogOpen && (
          <JoinSquadDialog
            initialCode={joinCode ?? undefined}
            onClose={handleJoinClose}
            onJoined={handleJoined}
          />
        )}
      </>
    );
  }

  const showTools = squads.length >= 4;

  return (
    <div>
      <motion.div
        key="squad-list"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-ink">
              My Squads
            </h1>
            <p className="font-heading text-sm text-ink-muted mt-1">
              {squads.length} squad{squads.length !== 1 ? "s" : ""}
              {readyCount > 0 && (
                <span className="text-success font-semibold">
                  {" "}· {readyCount} ready to book
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setJoinOpen(true)}
              className="brut-btn text-sm px-4 py-3 min-h-[44px] !bg-surface-card !text-ink !shadow-bruted-sm hover:!shadow-bruted"
            >
              <UserPlus className="w-4 h-4 mr-1.5 inline" />
              Join with code
            </button>
            <button
              onClick={() => router.push("/create")}
              className="brut-btn text-sm px-5 py-3 min-h-[44px]"
            >
              + New Squad
            </button>
          </div>
        </div>

        {showTools && (
          <div className="flex flex-wrap items-center gap-3 mb-5">
            <label className="relative flex-1 min-w-[220px] max-w-sm">
              <span className="sr-only">Search squads</span>
              <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search squads or destinations"
                className="brut-input w-full text-sm pl-9"
              />
            </label>
            <div className="flex items-center gap-1.5" role="group" aria-label="Filter squads">
              {(
                [
                  ["all", "All"],
                  ["active", "Active"],
                  ["ready", "Ready"],
                  ["past", "Past"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setFilter(value)}
                  aria-pressed={filter === value}
                  className={`font-mono text-[10px] font-bold uppercase tracking-wider px-3 py-2 min-h-[40px] rounded-bruted border-2 transition-colors ${
                    filter === value
                      ? "bg-ink text-surface border-ink"
                      : "bg-surface-card text-ink-muted border-ink/15 hover:border-ink/40 hover:text-ink"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeSquads.length > 0 && (
          <SquadGrid
            squads={activeSquads}
            memberId={memberId}
            onDeleteSquad={(squad) => {
              if (isMe(squad.createdBy)) setSquadToDelete(squad);
            }}
          />
        )}

        {pastSquads.length > 0 && (
          <section className="mt-10">
            <h2 className="font-display text-lg font-bold text-ink mb-3">
              Past trips
            </h2>
            <SquadGrid
              squads={pastSquads}
              memberId={memberId}
              onDeleteSquad={(squad) => {
                if (isMe(squad.createdBy)) setSquadToDelete(squad);
              }}
            />
          </section>
        )}

        {filtered.length === 0 && (
          <div className="brut-card text-center py-10">
            <p className="font-heading text-sm text-ink-muted">
              No squads match that search.
            </p>
          </div>
        )}
      </motion.div>

      {joinDialogOpen && (
        <JoinSquadDialog
          initialCode={joinCode ?? undefined}
          onClose={handleJoinClose}
          onJoined={handleJoined}
        />
      )}

      {squadToDelete && (
        <DeleteSquadConfirm
          squadName={squadToDelete.name}
          onCancel={() => setSquadToDelete(null)}
          onConfirm={async () => {
            await deleteSquad(squadToDelete.id);
            setSquadToDelete(null);
          }}
        />
      )}
    </div>
  );
}
