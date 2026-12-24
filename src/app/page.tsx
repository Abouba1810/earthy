"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Camera, Compass, HeartHandshake, Sparkles } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { Button } from "@/components/ui/Button";

export default function OnboardingPage() {
  const { t, session, authLoading } = useApp();
  const nextHref = session ? "/explore" : "/register";

  const features = [
    { icon: Compass, label: t("explore"), bg: "bg-sky/15", color: "text-sky" },
    { icon: Camera, label: t("capture"), bg: "bg-sun/40", color: "text-amber" },
    { icon: HeartHandshake, label: t("impact"), bg: "bg-mint/20", color: "text-mint" },
  ];

  return (
    <main className="sunset-gradient bg-checker relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-5 py-10">
      {/* Decorative bubbles */}
      <div className="pointer-events-none absolute -left-10 top-16 h-36 w-36 rounded-full bg-white/10" aria-hidden />
      <div className="pointer-events-none absolute -right-8 top-40 h-24 w-24 rounded-full bg-sun/30" aria-hidden />
      <div className="pointer-events-none absolute bottom-24 start-8 h-16 w-16 rounded-full bg-white/10" aria-hidden />

      <div className="absolute end-4 top-4 z-10 rounded-2xl border-[3px] border-ink bg-surface px-2 shadow-toy-sm">
        <LanguageSwitcher compact />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        className="relative flex w-full max-w-md flex-col items-center text-center"
      >
        {/* Mascot badge */}
        <div className="mascot-bob relative mb-4">
          <div className="flex h-44 w-44 items-center justify-center overflow-hidden rounded-full border-[4px] border-ink bg-[#f7f7f7] shadow-toy-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/mascot.jpg" alt="Earthy" className="h-full w-full scale-110 object-contain" />
          </div>
          <span className="absolute -end-2 -top-1 flex h-10 w-10 rotate-12 items-center justify-center rounded-full border-[3px] border-ink bg-sun shadow-toy-sm">
            <Sparkles className="h-5 w-5 text-ink" aria-hidden />
          </span>
        </div>

        <h1 className="font-display text-5xl font-bold text-white drop-shadow-[0_4px_0_rgba(27,42,74,0.85)]">Earthy</h1>
        <p className="mt-3 inline-flex items-center rounded-full border-[3px] border-ink bg-sun px-4 py-1.5 text-sm font-extrabold text-ink shadow-toy-sm">
          {t("tagline")}
        </p>
        <p className="mt-4 max-w-sm text-[15px] font-semibold leading-relaxed text-white/95">{t("heroText")}</p>

        <div className="mt-7 grid w-full grid-cols-3 gap-3">
          {features.map(({ icon: Icon, label, bg, color }) => (
            <div key={label} className="card-toy-sm flex flex-col items-center gap-1.5 px-2 py-3 text-xs font-bold text-ink">
              <span className={`flex h-10 w-10 items-center justify-center rounded-full border-2 border-ink ${bg}`}>
                <Icon className={`h-5 w-5 ${color}`} aria-hidden />
              </span>
              {label}
            </div>
          ))}
        </div>

        <div className="mt-7 w-full">
          <Link href={nextHref} className="block w-full">
            <Button
              size="lg"
              disabled={authLoading}
              className="w-full justify-between border-ink bg-sun px-6 text-ink hover:bg-[#ffdc5e] disabled:bg-sun/60"
            >
              <span>{t("startExploring")}</span>
              <ArrowRight className="h-5 w-5 rtl:rotate-180" aria-hidden />
            </Button>
          </Link>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm font-bold">
          <Link href="/login" className="rounded-full px-2 text-white underline decoration-2 underline-offset-4 hover:text-sun">
            {t("login")}
          </Link>
          <span className="text-white/60" aria-hidden>·</span>
          <Link href="/verify" className="rounded-full px-2 text-white/90 underline decoration-2 underline-offset-4 hover:text-sun">
            {t("verifyTitle")}
          </Link>
        </div>
      </motion.div>
    </main>
  );
}
