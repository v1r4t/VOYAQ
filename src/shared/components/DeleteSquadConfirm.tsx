"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Trash2 } from "lucide-react";

interface DeleteSquadConfirmProps {
  squadName: string;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}

export function DeleteSquadConfirm({ squadName, onConfirm, onCancel }: DeleteSquadConfirmProps) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    if (deleting) return;
    setDeleting(true);
    setError(null);
    try {
      await onConfirm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete squad");
      setDeleting(false);
    }
  }

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-ink/40"
          onClick={deleting ? undefined : onCancel}
        />
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="brut-card w-full max-w-md relative z-10 text-center space-y-6"
        >
          <div className="mx-auto w-14 h-14 rounded-bruted-lg border-2 border-ink flex items-center justify-center bg-error/10">
            <Trash2 className="w-7 h-7 text-error" />
          </div>

          <div className="space-y-2">
            <p className="font-display text-2xl font-bold text-ink">Delete {squadName}?</p>
            <p className="font-heading text-sm text-ink-muted">
              Members, votes and trip data will be removed. This can&apos;t be undone.
            </p>
          </div>

          <div className="flex gap-3">
            <button
              onClick={onCancel}
              disabled={deleting}
              className="flex-1 brut-btn text-sm !bg-surface-card !text-ink !shadow-bruted-sm hover:!shadow-bruted disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="flex-1 brut-btn text-sm !bg-error !text-surface disabled:opacity-50"
            >
              {deleting ? "Deleting..." : "Delete Squad"}
            </button>
          </div>

          {error && (
            <p className="font-heading text-xs text-error text-center">{error}</p>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}