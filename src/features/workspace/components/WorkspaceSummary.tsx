"use client";

import { Check, MapPin, DollarSign, Calendar, Users, PartyPopper, Clock, XCircle } from "lucide-react";
import type { Squad } from "@/types/squad";
import { Dialog } from "@/shared/components/Dialog";

interface WorkspaceSummaryProps {
  squad: Squad;
  onClose: () => void;
  onUpdate: (squad: Squad) => void;
  canManage?: boolean;
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" });
}

function getDays(start: string, end: string) {
  const s = new Date(start);
  const e = new Date(end);
  return Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

export function WorkspaceSummary({ squad, onClose, onUpdate, canManage = false }: WorkspaceSummaryProps) {
  const hasDest = !!squad.lockedDestination;
  const hasBudget = squad.lockedBudget !== undefined;
  const hasDates = !!squad.lockedDates;
  const allLocked = hasDest && hasBudget && hasDates;
  const isOrganizer = canManage;

  function handleBookTrip() {
    onUpdate({ ...squad, status: "booked" });
    onClose();
  }

  function handlePending() {
    onUpdate({ ...squad, status: "pending" });
    onClose();
  }

  function handleCancel() {
    onUpdate({ ...squad, status: "cancelled" });
    onClose();
  }

  const formatRupee = (n: number) => `₹${n.toLocaleString("en-IN")}`;

  return (
    <Dialog
      open
      onClose={onClose}
      title={allLocked ? "Trip Ready!" : "Trip Summary"}
      description={
        allLocked
          ? "All decisions locked. Ready to book."
          : `${[hasDest, hasBudget, hasDates].filter(Boolean).length}/3 decisions locked`
      }
      size="lg"
      footer={
        allLocked ? (
          isOrganizer ? (
            <div className="flex gap-2">
              <button
                onClick={handleCancel}
                className="flex-1 brut-btn text-sm min-h-[44px] !bg-surface-card !text-error !border-error/30 hover:!bg-error/5"
              >
                <XCircle className="w-4 h-4 mr-1 inline" />
                Cancel
              </button>
              <button
                onClick={handlePending}
                className="flex-1 brut-btn text-sm min-h-[44px] !bg-surface-card !text-ink !shadow-bruted-sm hover:!shadow-bruted"
              >
                <Clock className="w-4 h-4 mr-1 inline" />
                Pending
              </button>
              <button onClick={handleBookTrip} className="flex-1 brut-btn text-sm min-h-[44px]">
                Book Trip
              </button>
            </div>
          ) : (
            <p className="font-heading text-sm text-ink-muted text-center">
              Only the organizer can book or cancel this trip.
            </p>
          )
        ) : (
          <p className="font-heading text-sm text-ink-muted text-center">
            Lock all decisions to enable booking
          </p>
        )
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-center gap-2">
          {[
            { label: "Dest", locked: hasDest },
            { label: "Budget", locked: hasBudget },
            { label: "Dates", locked: hasDates },
          ].map((step) => (
            <div key={step.label} className="flex items-center gap-1.5">
              <div
                className={`w-3 h-3 rounded-full border-2 ${
                  step.locked ? "bg-success border-success" : "bg-white border-ink/20"
                }`}
              />
              <span
                className={`font-mono text-[10px] font-bold ${
                  step.locked ? "text-success" : "text-ink-muted"
                }`}
              >
                {step.label}
              </span>
            </div>
          ))}
        </div>

        <div
          className={`border-[2px] rounded-[12px] p-4 ${
            hasDest ? "border-success/30 bg-success/5" : "border-ink/10 bg-surface-alt"
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-[8px] flex items-center justify-center ${
                hasDest ? "bg-success" : "bg-ink/10"
              }`}
            >
              <MapPin className={`w-4 h-4 ${hasDest ? "text-white" : "text-ink-muted"}`} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-heading text-xs font-semibold text-ink-muted uppercase tracking-wider">
                Destination
              </p>
              {hasDest ? (
                <p className="font-display text-base font-bold text-ink truncate">
                  {squad.lockedDestination}
                </p>
              ) : (
                <p className="font-heading text-sm text-ink-muted italic">
                  Not decided yet
                </p>
              )}
            </div>
            {hasDest && <Check className="w-5 h-5 text-success shrink-0" />}
          </div>
        </div>

        <div
          className={`border-[2px] rounded-[12px] p-4 ${
            hasBudget ? "border-success/30 bg-success/5" : "border-ink/10 bg-surface-alt"
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-[8px] flex items-center justify-center ${
                hasBudget ? "bg-success" : "bg-ink/10"
              }`}
            >
              <DollarSign className={`w-4 h-4 ${hasBudget ? "text-white" : "text-ink-muted"}`} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-heading text-xs font-semibold text-ink-muted uppercase tracking-wider">
                Budget
              </p>
              {hasBudget ? (
                <p className="font-display text-base font-bold text-ink">
                  {formatRupee(squad.lockedBudget ?? 0)}{" "}
                  <span className="font-heading text-xs text-ink-muted font-normal">
                    /person
                  </span>
                </p>
              ) : (
                <p className="font-heading text-sm text-ink-muted italic">
                  Not decided yet
                </p>
              )}
            </div>
            {hasBudget && <Check className="w-5 h-5 text-success shrink-0" />}
          </div>
        </div>

        <div
          className={`border-[2px] rounded-[12px] p-4 ${
            hasDates ? "border-success/30 bg-success/5" : "border-ink/10 bg-surface-alt"
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-[8px] flex items-center justify-center ${
                hasDates ? "bg-success" : "bg-ink/10"
              }`}
            >
              <Calendar className={`w-4 h-4 ${hasDates ? "text-white" : "text-ink-muted"}`} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-heading text-xs font-semibold text-ink-muted uppercase tracking-wider">
                Dates
              </p>
              {hasDates ? (
                <p className="font-display text-base font-bold text-ink">
                  {formatDate(squad.lockedDates!.start)} – {formatDate(squad.lockedDates!.end)}
                  <span className="font-heading text-xs text-ink-muted font-normal ml-2">
                    ({getDays(squad.lockedDates!.start, squad.lockedDates!.end)} days)
                  </span>
                </p>
              ) : (
                <p className="font-heading text-sm text-ink-muted italic">
                  Not decided yet
                </p>
              )}
            </div>
            {hasDates && <Check className="w-5 h-5 text-success shrink-0" />}
          </div>
        </div>

        <div className="border-[2px] border-ink/10 rounded-[12px] p-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[8px] bg-accent flex items-center justify-center">
              <Users className="w-4 h-4 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-heading text-xs font-semibold text-ink-muted uppercase tracking-wider">
                Squad
              </p>
              <p className="font-display text-base font-bold text-ink">
                {squad.members.length} / {squad.memberLimit} members
              </p>
            </div>
            <div className="flex items-center gap-1">
              {squad.members.slice(0, 4).map((m) => (
                <div
                  key={m.id}
                  className={`w-6 h-6 rounded-full ${m.color} flex items-center justify-center ring-1 ring-white`}
                >
                  <span className="text-[8px] font-heading font-bold text-white">
                    {m.initial}
                  </span>
                </div>
              ))}
              {squad.members.length > 4 && (
                <span className="font-mono text-[10px] text-ink-muted">
                  +{squad.members.length - 4}
                </span>
              )}
            </div>
          </div>
        </div>

        {allLocked && (
          <div className="flex items-center justify-center gap-2 text-success">
            <PartyPopper className="w-4 h-4" />
            <span className="font-heading text-xs font-semibold">
              Every decision is locked
            </span>
          </div>
        )}
      </div>
    </Dialog>
  );
}
