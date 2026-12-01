"use client";

import { useState } from "react";
import { Dialog } from "./Dialog";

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
    <Dialog
      open
      onClose={() => {
        if (!deleting) onCancel();
      }}
      title={`Delete ${squadName}?`}
      description="Members, votes and trip data will be removed. This can't be undone."
      size="sm"
      footer={
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="flex-1 brut-btn text-sm !bg-surface-card !text-ink !shadow-bruted-sm hover:!shadow-bruted disabled:opacity-50 min-h-[44px]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="flex-1 brut-btn text-sm !bg-error !border-error !text-white disabled:opacity-50 min-h-[44px]"
          >
            {deleting ? "Deleting..." : "Delete Squad"}
          </button>
        </div>
      }
    >
      {error && (
        <p role="alert" className="font-heading text-xs text-error text-center">
          {error}
        </p>
      )}
    </Dialog>
  );
}
