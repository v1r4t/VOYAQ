"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Activity, RefreshCw } from "lucide-react";
import { useSquad } from "@/shared/providers/SquadContext";
import { SquadRepository, type SquadEvent } from "@/lib/repositories/squad";
import { formatShortDate } from "@/features/dashboard/lib/squad-state";

function relativeTime(value: string): string {
  const then = new Date(value).getTime();
  const now = Date.now();
  const diff = Math.max(0, now - then);
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatShortDate(value);
}

function eventTab(kind: string): string {
  if (kind.startsWith("destination")) return "destinations";
  if (kind.startsWith("budget")) return "budget";
  if (kind.startsWith("date")) return "dates";
  if (kind.startsWith("poll")) return "polls";
  return "squad";
}

export function ActivityFeed() {
  const { squads, isMe } = useSquad();
  const [repo] = useState(() => new SquadRepository());
  const [events, setEvents] = useState<SquadEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const squadMap = useMemo(
    () => new Map(squads.map((squad) => [squad.id, squad])),
    [squads],
  );

  const load = useCallback(async () => {
    if (squads.length === 0) return;

    try {
      const batches = await Promise.all(
        squads.map((squad) => repo.fetchSquadEvents(squad.id, 30)),
      );
      const merged = batches
        .flat()
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        )
        .slice(0, 60);
      setError(null);
      setEvents(merged);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load activity");
    } finally {
      setLoading(false);
    }
  }, [repo, squads]);

  const refresh = useCallback(() => {
    setLoading(true);
    void load();
  }, [load]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  function describe(event: SquadEvent): string {
    const squad = squadMap.get(event.squadId);
    const actor = squad?.members.find((member) => member.id === event.actorId);
    const actorName = actor ? (isMe(actor.id) ? "You" : actor.name) : "Someone";
    const meta = event.meta ?? {};
    const destination = typeof meta.destination === "string" ? meta.destination : "a destination";
    const question = typeof meta.question === "string" ? meta.question : "a poll";
    const start = typeof meta.start === "string" ? meta.start : null;
    const end = typeof meta.end === "string" ? meta.end : null;
    const dates = start && end ? `${formatShortDate(start)} – ${formatShortDate(end)}` : "dates";
    const memberId = typeof meta.member_id === "string" ? meta.member_id : null;
    const member = memberId
      ? squad?.members.find((candidate) => candidate.id === memberId)
      : null;
    const memberName = member
      ? isMe(member.id)
        ? "You"
        : member.name
      : "A member";

    switch (event.kind) {
      case "destination_locked":
        return `${actorName} locked ${destination}`;
      case "destination_unlocked":
        return `${actorName} unlocked the destination`;
      case "destination_vote":
        return `${actorName} voted for ${destination}`;
      case "budget_locked":
        return `${actorName} locked the squad budget`;
      case "budget_unlocked":
        return `${actorName} unlocked the budget`;
      case "budget_set":
        return `${actorName} set their budget`;
      case "dates_locked":
        return `${actorName} locked ${dates}`;
      case "dates_unlocked":
        return `${actorName} unlocked the dates`;
      case "date_proposed":
        return `${actorName} proposed ${dates}`;
      case "date_vote":
        return `${actorName} voted on ${dates}`;
      case "date_proposal_deleted":
        return `${actorName} removed a date proposal`;
      case "poll_created":
        return `${actorName} created a poll: “${question}”`;
      case "poll_vote":
        return `${actorName} voted in “${question}”`;
      case "poll_deleted":
        return `${actorName} deleted the poll “${question}”`;
      case "member_joined":
        if (memberId && event.actorId && memberId !== event.actorId) {
          return `${actorName} added ${memberName}`;
        }
        return `${memberName} joined the squad`;
      case "member_left":
        if (memberId && event.actorId && memberId !== event.actorId) {
          return `${actorName} removed ${memberName}`;
        }
        return `${memberName} left the squad`;
      case "trip_status": {
        const status = typeof meta.status === "string" ? meta.status : "updated";
        return `${actorName} marked the trip ${status}`;
      }
      default:
        return `${actorName} updated the squad`;
    }
  }

  if (squads.length === 0) {
    return (
      <div className="brut-card text-center py-10">
        <p className="font-heading text-sm text-ink-muted">
          Activity appears once you join a squad.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Activity</h1>
          <p className="font-heading text-sm text-ink-muted mt-1">
            Votes, locks and new members across your squads.
          </p>
        </div>
        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-wider text-ink-muted border-2 border-ink/15 rounded-bruted px-3 py-2 min-h-[40px] hover:text-ink hover:border-ink/40 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-bruted border-2 border-error/30 bg-error/5 px-4 py-3 font-heading text-sm text-error">
          {error}
        </div>
      )}

      {loading && events.length === 0 && (
        <div role="status" aria-label="Loading activity" className="space-y-3">
          {[0, 1, 2].map((index) => (
            <div key={index} className="brut-card !p-4">
              <div className="h-4 w-2/3 bg-surface-alt rounded animate-pulse" />
            </div>
          ))}
        </div>
      )}

      {!loading && events.length === 0 && (
        <div className="brut-card text-center py-10 space-y-2">
          <Activity className="w-8 h-8 text-ink-muted/50 mx-auto" />
          <p className="font-heading text-sm text-ink-muted">
            No activity yet. Vote on a destination or propose dates to start the log.
          </p>
        </div>
      )}

      <div className="space-y-2">
        {events.map((event) => {
          const squad = squadMap.get(event.squadId);
          if (!squad) return null;
          return (
            <Link
              key={event.id}
              href={`/workspace/${squad.id}?tab=${eventTab(event.kind)}`}
              className="brut-card !p-4 flex items-start gap-3 hover:shadow-bruted-lg transition-shadow"
            >
              <div className="w-8 h-8 rounded-bruted bg-accent/10 flex items-center justify-center shrink-0">
                <Activity className="w-4 h-4 text-accent" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-heading text-sm text-ink">
                  {describe(event)}
                </p>
                <p className="font-mono text-[10px] text-ink-muted mt-1">
                  {squad.name} · {relativeTime(event.createdAt)}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
