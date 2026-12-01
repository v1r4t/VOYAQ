"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Users } from "lucide-react";
import { useSquad } from "@/shared/providers/SquadContext";
import type { InvitePreview } from "@/lib/repositories/squad";
import { Dialog } from "@/shared/components/Dialog";

interface JoinSquadDialogProps {
  onClose: () => void;
  initialCode?: string;
  onJoined: (squadId: string) => void;
}

function normalizeInvite(raw: string): string {
  const value = raw.trim();
  if (!value.includes("/join/")) return value;
  return (value.split("/join/").pop() ?? "").split(/[?#]/)[0];
}

export function JoinSquadDialog({
  onClose,
  initialCode,
  onJoined,
}: JoinSquadDialogProps) {
  const { previewInvite, joinSquad } = useSquad();
  const [code, setCode] = useState(normalizeInvite(initialCode ?? ""));
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [busy, setBusy] = useState<"idle" | "loading" | "joining">(
    initialCode ? "loading" : "idle",
  );
  const [error, setError] = useState<string | null>(null);

  const lookup = useCallback(
    async (raw: string) => {
      const rawValue = raw.trim();
      const value = normalizeInvite(rawValue);
      if (!value) {
        setError("Enter an invite code");
        return;
      }

      setBusy("loading");
      setError(null);
      try {
        const result = await previewInvite(value);
        if (!result) {
          setError("No squad found with that code");
          setPreview(null);
          return;
        }
        if (result.alreadyMember) {
          onJoined(result.id);
          onClose();
          return;
        }
        setCode(value);
        setPreview(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not check that code");
      } finally {
        setBusy("idle");
      }
    },
    [previewInvite, onJoined, onClose],
  );

  // Auto-preview when opened from an invite link (?join=code).
  useEffect(() => {
    if (!initialCode) return;
    let cancelled = false;
    const codeToPreview = normalizeInvite(initialCode);

    previewInvite(codeToPreview)
      .then((result) => {
        if (cancelled) return;
        if (!result) {
          setError("No squad found with that code");
          return;
        }
        if (result.alreadyMember) {
          onJoined(result.id);
          onClose();
          return;
        }
        setPreview(result);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not check that code");
        }
      })
      .finally(() => {
        if (!cancelled) setBusy("idle");
      });

    return () => {
      cancelled = true;
    };
  }, [initialCode, previewInvite, onJoined, onClose]);

  async function handleJoin() {
    if (!preview || busy !== "idle") return;
    setBusy("joining");
    setError(null);
    const result = await joinSquad(code);
    setBusy("idle");
    if (result.error) {
      setError(result.error);
      return;
    }
    onJoined(result.squadId ?? preview.id);
    onClose();
  }

  return (
    <Dialog
      open
      onClose={() => {
        if (busy !== "joining") onClose();
      }}
      title={preview ? `Join ${preview.name}` : "Join a squad"}
      description={
        preview
          ? "You'll be added as a member. The organizer can remove you later."
          : "Paste the invite code or link your squad shared with you."
      }
      size="sm"
      footer={
        preview ? (
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => {
                setPreview(null);
                setError(null);
              }}
              disabled={busy === "joining"}
              className="flex-1 brut-btn text-sm !bg-surface-card !text-ink !shadow-bruted-sm hover:!shadow-bruted min-h-[44px] disabled:opacity-50"
            >
              Back
            </button>
            <button
              type="button"
              onClick={handleJoin}
              disabled={busy !== "idle" || preview.full}
              className="flex-1 brut-btn text-sm min-h-[44px] disabled:opacity-50"
            >
              {busy === "joining" ? "Joining..." : preview.full ? "Squad full" : "Join Squad"}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => void lookup(code)}
            disabled={busy !== "idle"}
            className="w-full brut-btn text-sm min-h-[44px] disabled:opacity-50 inline-flex items-center justify-center gap-2"
          >
            {busy === "loading" ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Checking...
              </>
            ) : (
              "Find squad"
            )}
          </button>
        )
      }
    >
      {preview ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-bruted border-2 border-ink/10 bg-surface-alt px-4 py-3">
            <span className="inline-flex items-center gap-2 font-heading text-sm text-ink-muted">
              <Users className="w-4 h-4" />
              Members
            </span>
            <span className="font-mono text-sm font-bold text-ink">
              {preview.memberCount} / {preview.memberLimit}
            </span>
          </div>
          {preview.destination && (
            <p className="font-mono text-xs text-ink-muted text-center">
              {preview.destination}
            </p>
          )}
          {preview.full && (
            <p className="font-heading text-xs text-error text-center">
              This squad is full.
            </p>
          )}
          {error && (
            <p role="alert" className="font-heading text-xs text-error text-center">
              {error}
            </p>
          )}
        </div>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void lookup(code);
          }}
          className="space-y-2"
        >
          <label
            htmlFor="join-code"
            className="font-heading text-xs font-semibold text-ink-light uppercase tracking-wider"
          >
            Invite code or link
          </label>
          <input
            id="join-code"
            value={code}
            onChange={(event) => {
              setCode(event.target.value);
              setError(null);
            }}
            placeholder="goa-crew-2026-a1b2"
            autoFocus
            className="brut-input w-full text-sm font-mono"
          />
          {busy === "loading" && (
            <p className="font-mono text-xs text-ink-muted">Checking invite…</p>
          )}
          {error && (
            <p role="alert" className="font-mono text-xs text-error">
              {error}
            </p>
          )}
        </form>
      )}
    </Dialog>
  );
}
