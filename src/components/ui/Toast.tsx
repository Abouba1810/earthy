"use client";

import { useApp } from "@/context/AppContext";

export function Toast() {
  const { toasts } = useApp();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-[2000] flex flex-col items-center gap-2 px-4" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`toast-in pointer-events-auto max-w-sm rounded-2xl px-4 py-2.5 text-sm font-medium shadow-lg ${
            t.kind === "success" ? "bg-impact text-white" : t.kind === "error" ? "bg-red-600 text-white" : "bg-primary text-white"
          }`}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
