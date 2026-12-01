"use client";

import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { LogOut, User, Bell, MapPin, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/shared/providers/AuthContext";

export default function SettingsPage() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const metadata = user?.user_metadata;
  const metadataName = metadata?.display_name ?? metadata?.full_name ?? metadata?.name;
  const displayName =
    (typeof metadataName === "string" && metadataName.trim()) || "You";
  const compactName = displayName.trim().split(/\s+/)[0] || "You";

  async function handleSignOut() {
    sessionStorage.removeItem("voyaq_username");
    await signOut();
    router.push("/");
  }

  return (
    <div>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-2xl space-y-6"
      >
        <h1 className="font-display text-2xl font-bold text-ink">Settings</h1>

        <div className="space-y-4">
          <div className="brut-card space-y-4">
            <div className="flex items-center gap-3">
              <User className="w-5 h-5 text-ink-muted" />
              <span className="font-heading text-sm font-bold text-ink">Account</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-heading text-sm text-ink-muted">Username</span>
              <span className="font-mono text-sm text-ink">@{compactName}</span>
            </div>
          </div>

          <div className="brut-card space-y-4">
            <div className="flex items-center gap-3">
              <Bell className="w-5 h-5 text-ink-muted" />
              <span className="font-heading text-sm font-bold text-ink">
                Notifications
              </span>
            </div>

            <Link
              href="/notifications"
              className="flex items-center gap-3 rounded-bruted border-2 border-ink/10 p-4 hover:border-accent/40 hover:bg-accent/5 transition-colors"
            >
              <div className="flex-1 min-w-0">
                <p className="font-heading text-sm font-bold text-ink">
                  Squad activity
                </p>
                <p className="font-mono text-xs text-ink-muted">
                  Votes, locks and new members, in one feed.
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-ink-muted shrink-0" />
            </Link>

            <div className="rounded-bruted border-2 border-dashed border-ink/15 bg-surface-alt/50 p-4 space-y-1">
              <div className="flex items-center gap-2 font-heading text-sm font-bold text-ink">
                <MapPin className="w-4 h-4 text-ink-muted" />
                Travel alerts
              </div>
              <p className="text-sm text-ink-muted">
                State advisories and weather alerts are on the Latest page.
                Push and email notifications are coming after beta.
              </p>
              <Link
                href="/latest"
                className="inline-block font-mono text-xs font-bold text-accent hover:underline pt-1"
              >
                Open Latest & Intel →
              </Link>
            </div>
          </div>

          <button
            onClick={handleSignOut}
            className="w-full brut-card !p-4 flex items-center justify-center gap-2 hover:bg-error/5 hover:border-error/30 transition-colors"
          >
            <LogOut className="w-4 h-4 text-error" />
            <span className="font-heading text-sm font-bold text-error">Sign Out</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
