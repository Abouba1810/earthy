"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect } from "react";

type Props = {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  /** "sheet" slides from bottom (mobile), "modal" centers. */
  variant?: "sheet" | "modal";
};

export function Modal({ open, onClose, title, children, variant = "modal" }: Props) {
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[1000] flex items-end justify-center bg-black/30 sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.18 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            onClick={(e) => e.stopPropagation()}
            initial={reduce ? false : variant === "sheet" ? { y: "100%" } : { opacity: 0, scale: 0.97 }}
            animate={reduce ? undefined : variant === "sheet" ? { y: 0 } : { opacity: 1, scale: 1 }}
            exit={reduce ? undefined : variant === "sheet" ? { y: "100%" } : { opacity: 0, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 420, damping: 36 }}
            className={
              variant === "sheet"
                ? "safe-bottom max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-[2rem] border-t-[3px] border-ink bg-surface shadow-2xl"
                : "max-h-[88dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-[1.75rem] border-[3px] border-ink bg-surface shadow-toy-lg"
            }
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b-[3px] border-ink/10 bg-surface/95 px-5 py-3 backdrop-blur">
              <h2 className="font-display text-lg font-semibold text-ink">{title}</h2>
              <button onClick={onClose} aria-label="Fermer" className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-ink bg-canvas text-ink hover:bg-sun">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function BottomSheet(props: Omit<Props, "variant">) {
  return <Modal {...props} variant="sheet" />;
}
