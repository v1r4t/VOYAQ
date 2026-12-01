"use client";

import { useEffect, useState } from "react";
import { CloudOff, RefreshCw, Zap } from "lucide-react";
import { useSquad } from "@/shared/providers/SquadContext";
import { cn } from "@/utils/cn";

export function SyncStatus() {
  const {
    syncStatus,
    pendingMutations,
    isRealtimeConnected,
    retryFailedMutations,
    refreshSquads,
  } = useSquad();
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  if (!online) {
    return (
      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-warning">
        <CloudOff className="w-3 h-3" />
        Offline
      </span>
    );
  }

  if (syncStatus === "error" || syncStatus === "conflict") {
    return (
      <button
        type="button"
        onClick={() => {
          void retryFailedMutations();
          void refreshSquads();
        }}
        className="inline-flex items-center gap-1.5 font-mono text-[10px] text-error hover:underline"
        title="Retry sync"
      >
        <RefreshCw className="w-3 h-3" />
        Sync issue
      </button>
    );
  }

  if (syncStatus === "pending" || pendingMutations > 0) {
    return (
      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-warning">
        <RefreshCw className="w-3 h-3 animate-spin" />
        {pendingMutations > 0 ? `Saving ${pendingMutations}` : "Saving"}
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-mono text-[10px]",
        isRealtimeConnected ? "text-success" : "text-ink-muted",
      )}
      title={isRealtimeConnected ? "Live sync connected" : "Synced"}
    >
      <Zap className={cn("w-3 h-3", isRealtimeConnected && "fill-current")} />
      {isRealtimeConnected ? "Live" : "Synced"}
    </span>
  );
}
