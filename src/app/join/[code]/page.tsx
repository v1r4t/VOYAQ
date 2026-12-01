"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Users, ArrowRight, AlertCircle, Loader2 } from "lucide-react";
import { useSquad } from "@/shared/providers/SquadContext";
import type { InvitePreview } from "@/lib/repositories/squad";
import { trackEvent, VOYAQ_EVENTS } from "@/lib/analytics";

export default function JoinPage() {
  const params = useParams();
  const router = useRouter();
  const { previewInvite, joinSquad } = useSquad();
  const code = params.code as string;

  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [invalid, setInvalid] = useState(false);
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    previewInvite(code)
      .then((result) => {
        if (cancelled) return;
        if (!result) {
          setInvalid(true);
          return;
        }
        setPreview(result);
        if (result.alreadyMember) {
          router.replace(`/workspace/${result.id}`);
        }
      })
      .catch(() => {
        if (!cancelled) setInvalid(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [code, previewInvite, router]);

  async function handleJoin() {
    if (!preview || joining) return;
    setJoining(true);
    setJoinError(null);
    trackEvent(VOYAQ_EVENTS.INVITE_ACCEPTED, {
      squad_id: preview.id,
      squad_name: preview.name,
      invite_code: code,
      member_count: preview.memberCount,
    });

    const result = await joinSquad(code);
    setJoining(false);

    if (result.error) {
      setJoinError(result.error);
      return;
    }

    router.push(`/workspace/${result.squadId ?? preview.id}`);
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div
          role="status"
          aria-label="Loading invite"
          className="brut-card w-full max-w-md text-center space-y-4"
        >
          <Loader2 className="w-6 h-6 text-accent mx-auto animate-spin" />
          <p className="font-heading text-sm text-ink-muted">
            Checking your invite...
          </p>
        </div>
      </div>
    );
  }

  if (invalid || !preview) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="brut-card w-full max-w-md text-center space-y-6"
        >
          <div className="mx-auto w-14 h-14 rounded-bruted-lg border-2 border-error/30 flex items-center justify-center bg-error/5">
            <AlertCircle className="w-7 h-7 text-error" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold text-ink">
              Invalid Invite Code
            </h1>
            <p className="font-heading text-sm text-ink-muted">
              This invite link doesn&apos;t match any squad.
            </p>
          </div>
          <button
            onClick={() => router.push("/dashboard")}
            className="brut-btn w-full text-sm min-h-[44px]"
          >
            Back to Dashboard
          </button>
        </motion.div>
      </div>
    );
  }

  const isFull = preview.full;

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="brut-card w-full max-w-md relative z-10 text-center space-y-6"
      >
        <div className="mx-auto w-14 h-14 rounded-bruted-lg border-2 border-accent/20 flex items-center justify-center bg-accent/5">
          <Users className="w-7 h-7 text-accent" />
        </div>
        <div className="space-y-2">
          <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">
            You&apos;re invited to
          </p>
          <h1 className="font-display text-2xl font-bold text-ink">
            {preview.name}
          </h1>
          {preview.destination && (
            <p className="font-mono text-sm text-ink-muted">
              {preview.destination}
            </p>
          )}
        </div>

        <div className="brut-card !p-4 !shadow-bruted-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-heading text-sm text-ink-muted">Members</span>
            <span className="font-mono text-sm font-bold text-ink">
              {preview.memberCount} / {preview.memberLimit}
            </span>
          </div>
          {isFull && (
            <p className="font-mono text-xs text-error">
              This squad is full.
            </p>
          )}
        </div>

        <div className="flex gap-3">
          <button
            onClick={() => router.push("/dashboard")}
            className="flex-1 brut-btn text-sm !bg-surface-card !text-ink !shadow-bruted-sm hover:!shadow-bruted min-h-[44px]"
          >
            Not now
          </button>
          <button
            onClick={handleJoin}
            disabled={joining || isFull}
            className="flex-1 brut-btn text-sm flex items-center justify-center gap-2 disabled:opacity-50 min-h-[44px]"
          >
            {joining ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Joining...
              </>
            ) : (
              <>
                Join Squad
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>

        {joinError && (
          <p role="alert" className="font-heading text-xs text-error">
            {joinError}
          </p>
        )}
      </motion.div>
    </div>
  );
}
