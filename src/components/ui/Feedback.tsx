"use client";

import { AlertTriangle, Inbox, Loader2 } from "lucide-react";

export function LoadingState({ label = "Chargement…" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-secondary" role="status" aria-live="polite">
      <Loader2 className="h-6 w-6 animate-spin" aria-hidden />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function ErrorState({ message, actionLabel, onAction }: { message: string; actionLabel?: string; onAction?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-hairline bg-surface p-6 text-center" role="alert">
      <AlertTriangle className="h-6 w-6 text-amber" aria-hidden />
      <p className="text-sm text-primary">{message}</p>
      {actionLabel && onAction && (
        <button onClick={onAction} className="min-h-[44px] rounded-xl bg-accent px-4 text-sm font-medium text-white">
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, description, icon }: { title: string; description?: string; icon?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-hairline bg-surface/60 p-8 text-center">
      <div className="text-secondary" aria-hidden>
        {icon ?? <Inbox className="h-7 w-7" />}
      </div>
      <p className="text-sm font-medium text-primary">{title}</p>
      {description && <p className="max-w-xs text-xs text-secondary">{description}</p>}
    </div>
  );
}
