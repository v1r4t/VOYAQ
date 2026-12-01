"use client";

import Link from "next/link";
import { Wallet } from "lucide-react";
import type { Squad } from "@/types/squad";
import { useExpenses } from "@/features/expense/hooks/useExpenses";
import { formatRupee } from "@/utils/currency";

export function TripExpenseSummary({ squad }: { squad: Squad }) {
  const { expenses, summary, loading, error } = useExpenses(
    squad.id,
    squad.members.map((member) => member.id),
  );

  if (error) return null;

  return (
    <section className="mt-4 border-2 border-ink/10 rounded-[14px] bg-white p-5">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <Wallet className="w-4 h-4 text-accent" />
          <h2 className="font-heading text-sm font-bold text-ink">Expenses</h2>
        </div>
        <Link
          href={`/trip/${squad.id}/expenses`}
          className="font-mono text-[10px] font-bold uppercase tracking-wider text-accent hover:underline"
        >
          Open expenses →
        </Link>
      </div>

      {loading ? (
        <div className="h-10 bg-surface-alt rounded animate-pulse" aria-label="Loading expenses" />
      ) : expenses.length === 0 ? (
        <p className="font-heading text-xs text-ink-muted">
          Nothing logged yet. Add the first expense and VOYAQ will split it for the squad.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="font-mono text-[10px] text-ink-muted uppercase tracking-wider">
              Total spent
            </p>
            <p className="font-display text-xl font-extrabold text-ink">
              {formatRupee(summary.totalSpent)}
            </p>
          </div>
          <div>
            <p className="font-mono text-[10px] text-ink-muted uppercase tracking-wider">
              Per person
            </p>
            <p className="font-display text-xl font-extrabold text-ink">
              {formatRupee(summary.perPerson)}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
