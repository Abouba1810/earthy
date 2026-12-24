"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { Compass, BookOpen, Award } from "lucide-react";
import { useApp } from "@/context/AppContext";

export function FloatingNavigation() {
  const pathname = usePathname();
  const { t } = useApp();
  const tabs = [
    { href: "/explore", label: t("explore"), icon: Compass, color: "bg-sky" },
    { href: "/impact", label: t("impact"), icon: Award, color: "bg-mint" },
    { href: "/journal", label: t("journal"), icon: BookOpen, color: "bg-grape" },
  ];
  return (
    <nav
      aria-label="Navigation principale"
      className="safe-bottom fixed inset-x-0 bottom-0 z-[900] px-4 pb-3"
    >
      <div className="mx-auto flex max-w-md items-center justify-around gap-1 rounded-[1.75rem] border-[3px] border-ink bg-surface p-1.5 shadow-toy-lg">
        {tabs.map((tab) => {
          const active = pathname.startsWith(tab.href);
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-[54px] flex-1 flex-col items-center justify-center gap-0.5 rounded-3xl font-display text-[11px] font-semibold transition-all ${
                active ? "text-white" : "text-secondary hover:text-ink"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="nav-pill"
                  className={`absolute inset-0 rounded-3xl border-[3px] border-ink ${tab.color} shadow-toy-sm`}
                  transition={{ type: "spring", stiffness: 500, damping: 38 }}
                />
              )}
              <Icon className={`relative h-5 w-5 ${active ? "-translate-y-0.5" : ""}`} aria-hidden />
              <span className="relative">{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
