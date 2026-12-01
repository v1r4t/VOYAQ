import type { Squad, WorkspaceTab } from "@/types/squad";

export type SquadPhase =
  | "planning"
  | "voting"
  | "ready"
  | "booked"
  | "pending"
  | "cancelled";

export function isAllLocked(squad: Squad): boolean {
  return (
    !!squad.lockedDestination &&
    squad.lockedBudget !== undefined &&
    !!squad.lockedDates
  );
}

/**
 * The stored status is only authoritative for explicit trip states. Planning
 * phases are derived from the decisions so a squad cannot sit at "planning"
 * with all three decisions locked.
 */
export function getSquadPhase(squad: Squad): SquadPhase {
  if (
    squad.status === "booked" ||
    squad.status === "pending" ||
    squad.status === "cancelled"
  ) {
    return squad.status;
  }

  if (isAllLocked(squad)) return "ready";

  const hasActivity =
    squad.votes.length > 0 ||
    squad.budgetPreferences.length > 0 ||
    squad.dateProposals.length > 0 ||
    squad.destinations.length > 0;

  return hasActivity ? "voting" : "planning";
}

export function getSquadHref(squad: Squad): string {
  if (!isAllLocked(squad)) return `/workspace/${squad.id}`;
  return `/trip/${squad.id}`;
}

export interface NextAction {
  label: string;
  tab: WorkspaceTab | null;
  tone: "neutral" | "action" | "waiting" | "ready";
}

export function getNextAction(squad: Squad, memberId: string): NextAction {
  const phase = getSquadPhase(squad);

  if (phase === "cancelled") {
    return {
      label:
        squad.createdBy === memberId
          ? "Book this trip again"
          : "View cancelled trip",
      tab: null,
      tone: "neutral",
    };
  }
  if (phase === "booked" || phase === "pending") {
    return { label: "View trip", tab: null, tone: "ready" };
  }
  if (phase === "ready") {
    return { label: "Trip ready — open it", tab: null, tone: "ready" };
  }
  if (squad.destinations.length === 0) {
    return { label: "Add destinations to vote on", tab: "destinations", tone: "action" };
  }
  if (!squad.votes.some((v) => v.memberId === memberId)) {
    return { label: "Cast your destination vote", tab: "destinations", tone: "action" };
  }
  if (!squad.budgetPreferences.some((p) => p.memberId === memberId)) {
    return { label: "Set your budget", tab: "budget", tone: "action" };
  }
  if (squad.dateProposals.length === 0) {
    return { label: "Propose travel dates", tab: "dates", tone: "action" };
  }
  if (!squad.dateProposals.some((p) => p.votes.includes(memberId))) {
    return { label: "Vote on dates", tab: "dates", tone: "action" };
  }
  return { label: "Waiting on the rest of the squad", tab: "squad", tone: "waiting" };
}

export function getSquadDates(
  squad: Squad,
): { start: string; end: string } | null {
  if (squad.lockedDates) return squad.lockedDates;

  const leading = [...squad.dateProposals].sort(
    (a, b) => b.votes.length - a.votes.length,
  )[0];

  return leading ? { start: leading.startDate, end: leading.endDate } : null;
}

export function formatShortDate(value: string): string {
  return new Date(value).toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
  });
}

export function getDaysUntil(value: string): number {
  const start = new Date(value);
  const today = new Date();
  start.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  return Math.round((start.getTime() - today.getTime()) / 86400000);
}
