"use client";

import { motion } from "framer-motion";
import { User } from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/shared/providers/AuthContext";

export default function ProfilePage() {
  const { user } = useAuth();
  const metadata = user?.user_metadata;
  const metadataName = metadata?.display_name ?? metadata?.full_name ?? metadata?.name;
  const displayName =
    (typeof metadataName === "string" && metadataName.trim()) || "You";
  const compactName = displayName.trim().split(/\s+/)[0] || "You";
  const initial = compactName[0]?.toUpperCase() ?? "Y";
  const memberSince = user?.created_at
    ? new Date(user.created_at).toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric",
      })
    : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-2xl space-y-6"
    >
      <h1 className="font-display text-2xl font-bold text-ink">Profile</h1>

      <div className="brut-card space-y-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-bruted-lg border-2 border-ink bg-peach flex items-center justify-center">
            <span className="font-display text-2xl font-bold text-ink">{initial}</span>
          </div>
          <div>
            <p className="font-display text-xl font-bold text-ink">{displayName}</p>
            <p className="font-heading text-sm text-ink-muted">
              {memberSince ? `Member since ${memberSince}` : "New member"}
            </p>
          </div>
        </div>

        <div className="border-t border-ink/10 pt-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-heading text-sm text-ink-muted">Username</span>
            <span className="font-mono text-sm text-ink">@{compactName}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="font-heading text-sm text-ink-muted">Status</span>
            <span className="font-mono text-sm text-success font-bold">Active</span>
          </div>
        </div>
      </div>

      <Link
        href="/settings"
        className="brut-card !p-4 flex items-center justify-between hover:shadow-bruted-lg transition-shadow block"
      >
        <div className="flex items-center gap-3">
          <User className="w-5 h-5 text-ink-muted" />
          <span className="font-heading text-sm font-bold text-ink">Settings</span>
        </div>
        <span className="font-mono text-xs text-ink-muted">→</span>
      </Link>
    </motion.div>
  );
}
