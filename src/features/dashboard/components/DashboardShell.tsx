"use client";

import { ReactNode } from "react";
import Link from "next/link";
import { Bell, RefreshCw, X } from "lucide-react";
import { DashboardNav } from "./DashboardNav";
import { UserAvatarDropdown } from "./UserAvatarDropdown";
import { SyncStatus } from "@/shared/components/SyncStatus";
import { useSquad } from "@/shared/providers/SquadContext";

interface DashboardShellProps {
  children: ReactNode;
}

export function DashboardShell({ children }: DashboardShellProps) {
  const { error, clearError, refreshSquads } = useSquad();

  return (
    <div className="min-h-screen bg-surface">
      <header className="border-b-2 border-ink bg-surface-card">
        <div className="max-w-6xl mx-auto px-4 py-0 flex items-center justify-between h-16 gap-4">
          <Link
            href="/dashboard"
            className="font-display text-xl font-bold text-ink hover:text-accent transition-colors"
          >
            VOYAQ
          </Link>
          <div className="flex items-center gap-3">
            <div className="hidden sm:block">
              <SyncStatus />
            </div>
            <Link
              href="/notifications"
              aria-label="Activity and notifications"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-bruted text-ink-muted hover:text-ink hover:bg-surface-alt transition-colors"
            >
              <Bell className="w-5 h-5" />
            </Link>
            <UserAvatarDropdown />
          </div>
        </div>
      </header>

      <DashboardNav />

      {error && (
        <div role="alert" className="border-b-2 border-error/30 bg-error/5">
          <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-3">
            <p className="font-heading text-sm text-error flex-1 min-w-0">
              {error}
            </p>
            <button
              type="button"
              onClick={() => {
                clearError();
                void refreshSquads();
              }}
              className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-error border-2 border-error/30 rounded-bruted px-3 py-2 min-h-[40px] hover:bg-error/10 transition-colors"
            >
              <RefreshCw className="w-3 h-3" />
              Retry
            </button>
            <button
              type="button"
              onClick={clearError}
              aria-label="Dismiss error"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-bruted text-error hover:bg-error/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <main className="max-w-6xl mx-auto px-4 py-8 pb-24 md:pb-8">
        {children}
      </main>
    </div>
  );
}
