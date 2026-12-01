"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Calendar, Trash2, Users } from "lucide-react";
import type { Squad } from "@/types/squad";
import {
  formatShortDate,
  getDaysUntil,
  getNextAction,
  getSquadDates,
  getSquadHref,
  getSquadPhase,
  type SquadPhase,
} from "../lib/squad-state";

interface SquadCardProps {
  squad: Squad;
  memberId: string;
  onDelete?: () => void;
}

const phaseConfig: Record<
  SquadPhase,
  { label: string; className: string }
> = {
  planning: { label: "Planning", className: "bg-clay-light text-ink" },
  voting: { label: "Voting", className: "bg-peach text-ink" },
  ready: { label: "Ready", className: "bg-success text-surface" },
  pending: { label: "Pending", className: "bg-amber-400 text-ink" },
  booked: { label: "Booked", className: "bg-ink text-surface" },
  cancelled: { label: "Cancelled", className: "bg-error/20 text-error" },
};

export function SquadCard({ squad, memberId, onDelete }: SquadCardProps) {
  const phase = getSquadPhase(squad);
  const status = phaseConfig[phase];
  const destination =
    squad.lockedDestination || squad.destination || squad.destinations[0] || "Undecided";
  const next = getNextAction(squad, memberId);
  const dates = getSquadDates(squad);
  const daysUntil = dates ? getDaysUntil(dates.start) : null;

  const hasDest = !!squad.lockedDestination;
  const hasBudget = squad.lockedBudget !== undefined;
  const hasDates = !!squad.lockedDates;
  const lockCount = [hasDest, hasBudget, hasDates].filter(Boolean).length;

  const actionTone =
    next.tone === "action"
      ? "text-accent"
      : next.tone === "ready"
        ? "text-success"
        : "text-ink-muted";

  return (
    <motion.div
      whileTap={{ scale: 0.99 }}
      className="relative group h-full"
    >
      <Link
        href={getSquadHref(squad)}
        aria-label={`Open ${squad.name}`}
        className="brut-card w-full h-full text-left cursor-pointer hover:shadow-bruted-lg hover:translate-x-[-2px] hover:translate-y-[-2px] transition-all duration-150 block"
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="min-w-0">
            <h3 className="font-heading text-lg font-bold text-ink truncate">
              {squad.name}
            </h3>
            <p className="font-mono text-sm text-ink-muted truncate">
              {destination}
            </p>
          </div>
          <span
            className={`font-mono text-xs px-3 py-1 rounded-bruted shrink-0 ${status.className}`}
          >
            {status.label}
          </span>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className="flex items-center gap-2">
              <Users className="w-4 h-4 text-ink-muted shrink-0" />
              <span className="font-mono text-sm text-ink">
                {squad.members.length} / {squad.memberLimit}
              </span>
            </span>

            {dates && (
              <span className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-ink-muted shrink-0" />
                <span className="font-mono text-xs text-ink-muted">
                  {formatShortDate(dates.start)} – {formatShortDate(dates.end)}
                  {!hasDates && " (leading)"}
                </span>
              </span>
            )}

            {phase === "booked" && daysUntil !== null && daysUntil >= 0 && (
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-accent">
                in {daysUntil}d
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              {[
                { label: "Dest", locked: hasDest },
                { label: "Budget", locked: hasBudget },
                { label: "Dates", locked: hasDates },
              ].map((step) => (
                <div
                  key={step.label}
                  className={`w-2 h-2 rounded-full ${
                    step.locked ? "bg-success" : "bg-ink/15"
                  }`}
                  title={`${step.label}: ${step.locked ? "Locked" : "Pending"}`}
                />
              ))}
            </div>
            <span className="font-mono text-[10px] text-ink-muted">
              {lockCount}/3 decisions
            </span>
            {squad.votes.length > 0 && (
              <span className="font-mono text-[10px] text-ink-muted">
                · {squad.votes.length} vote{squad.votes.length !== 1 ? "s" : ""}
              </span>
            )}
          </div>

          <div className={`flex items-center gap-1.5 ${actionTone}`}>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            <span className="font-heading text-xs font-semibold truncate">
              {next.label}
            </span>
          </div>

          <div className="flex items-center gap-1.5 pt-1 pr-10">
            {squad.members.slice(0, 5).map((m) => (
              <div
                key={m.id}
                className={`w-7 h-7 rounded-full ${m.color} flex items-center justify-center ring-2 ring-white relative`}
              >
                <span className="text-xs font-heading font-bold text-white">
                  {m.initial}
                </span>
                {m.verified && (
                  <span className="absolute -top-1 -right-1 w-3 h-3 bg-success rounded-full border border-surface" />
                )}
              </div>
            ))}
            {squad.members.length > 5 && (
              <span className="font-mono text-xs text-ink-muted ml-1">
                +{squad.members.length - 5}
              </span>
            )}
          </div>
        </div>
      </Link>

      {onDelete && (
        <button
          type="button"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onDelete();
          }}
          className="absolute bottom-3 right-3 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-bruted border border-ink/15 text-ink-muted hover:text-error hover:border-error/40 hover:bg-error/5 transition-colors opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100"
          aria-label={`Delete ${squad.name}`}
        >
          <Trash2 className="w-4 h-4" />
        </button>
      )}
    </motion.div>
  );
}
