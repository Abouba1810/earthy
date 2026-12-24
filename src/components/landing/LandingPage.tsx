"use client";

import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  Camera,
  CheckCircle2,
  Compass,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";

export function LandingPage() {
  const { t, session, authLoading } = useApp();
  const startHref = !authLoading && session ? "/explore" : "/register";

  const steps = [
    { n: 1, title: t("step1Title"), desc: t("step1Desc"), icon: Compass, bg: "bg-sky/15", color: "text-sky" },
    { n: 2, title: t("step2Title"), desc: t("step2Desc"), icon: Camera, bg: "bg-sun/60", color: "text-amber" },
    { n: 3, title: t("step3Title"), desc: t("step3Desc"), icon: Users, bg: "bg-mint/20", color: "text-mint" },
    { n: 4, title: t("step4Title"), desc: t("step4Desc"), icon: Award, bg: "bg-grape/15", color: "text-grape" },
  ];

  const features = [
    { title: t("explore"), desc: t("featureMapDesc"), icon: Compass, bg: "bg-sky/15", color: "text-sky" },
    { title: t("capture"), desc: t("featureCaptureDesc"), icon: Camera, bg: "bg-sun/60", color: "text-amber" },
    { title: t("journal"), desc: t("featureJournalDesc"), icon: BookOpen, bg: "bg-grape/15", color: "text-grape" },
    { title: t("impact"), desc: t("featureImpactDesc"), icon: Award, bg: "bg-mint/20", color: "text-mint" },
  ];

  const orgPoints = [t("forOrgsPoint1"), t("forOrgsPoint2"), t("forOrgsPoint3")];

  return (
    <main className="min-h-dvh bg-canvas">
      {/* Hero */}
      <section className="sunset-gradient bg-checker relative overflow-hidden px-5 pb-12 pt-5">
        <div className="pointer-events-none absolute -left-10 top-24 h-36 w-36 rounded-full bg-white/10" aria-hidden />
        <div className="pointer-events-none absolute -right-8 top-44 h-24 w-24 rounded-full bg-sun/30" aria-hidden />
        <div className="pointer-events-none absolute bottom-24 start-8 h-16 w-16 rounded-full bg-white/10" aria-hidden />

        <div className="relative mx-auto flex max-w-3xl items-center justify-between gap-3">
          <span className="flex items-center gap-2 font-display text-xl font-bold text-white drop-shadow-[0_2px_0_rgba(27,42,74,0.85)]">
            <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border-[3px] border-ink bg-[#f7f7f7] shadow-toy-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/mascot-512.jpg" alt="" width={40} height={40} className="h-full w-full scale-110 object-contain" />
            </span>
            Earthy
          </span>
          <span className="rounded-2xl border-[3px] border-ink bg-surface px-2 shadow-toy-sm">
            <LanguageSwitcher compact />
          </span>
        </div>

        <div className="relative mx-auto mt-8 flex max-w-xl flex-col items-center text-center">
          <div className="mascot-bob relative mb-4">
            <div className="flex h-40 w-40 items-center justify-center overflow-hidden rounded-full border-[4px] border-ink bg-[#f7f7f7] shadow-toy-lg sm:h-44 sm:w-44">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/mascot-512.jpg" alt="Earthy" width={176} height={176} fetchPriority="high" className="h-full w-full scale-110 object-contain" />
            </div>
            <span className="absolute -end-2 -top-1 flex h-10 w-10 rotate-12 items-center justify-center rounded-full border-[3px] border-ink bg-sun shadow-toy-sm">
              <Sparkles className="h-5 w-5 text-ink" aria-hidden />
            </span>
          </div>

          <h1 className="font-display text-5xl font-bold text-white drop-shadow-[0_4px_0_rgba(27,42,74,0.85)]">Earthy</h1>
          <p className="mt-3 inline-flex items-center rounded-full border-[3px] border-ink bg-sun px-4 py-1.5 text-sm font-extrabold text-ink shadow-toy-sm">
            {t("tagline")}
          </p>
          <p className="mt-4 max-w-md text-[15px] font-semibold leading-relaxed text-white/95">{t("heroText")}</p>

          <div className="mt-7 flex w-full flex-col gap-3 sm:flex-row">
            <Link
              href={startHref}
              className="inline-flex min-h-[52px] flex-1 items-center justify-between gap-2 rounded-2xl border-[3px] border-ink bg-sun px-6 py-3 font-display text-base font-bold text-ink shadow-toy transition-all hover:bg-[#ffdc5e] active:translate-y-[3px] active:shadow-none"
            >
              <span>{t("startExploring")}</span>
              <ArrowRight className="h-5 w-5 rtl:rotate-180" aria-hidden />
            </Link>
            <a
              href="#how"
              className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl border-[3px] border-ink bg-surface px-5 py-3 font-display text-base font-bold text-ink shadow-toy transition-all hover:bg-canvas active:translate-y-[3px] active:shadow-none"
            >
              {t("seeHowItWorks")}
            </a>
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
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-3xl scroll-mt-4 px-5 py-10">
        <h2 className="text-center font-display text-2xl font-bold text-ink sm:text-3xl">{t("howItWorks")}</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {steps.map(({ n, title, desc, icon: Icon, bg, color }) => (
            <article key={n} className="card-toy relative p-4 pt-5">
              <span className="absolute -top-3 end-4 flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-ink bg-sun font-display text-base font-bold text-ink shadow-toy-sm">
                {n}
              </span>
              <span className={`mb-3 mt-1 flex h-11 w-11 items-center justify-center rounded-full border-2 border-ink ${bg}`}>
                <Icon className={`h-5 w-5 ${color}`} aria-hidden />
              </span>
              <h3 className="font-display text-lg font-bold text-ink">{title}</h3>
              <p className="mt-1 text-sm font-semibold leading-relaxed text-ink/75">{desc}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-3xl px-5 pb-10">
        <h2 className="text-center font-display text-2xl font-bold text-ink sm:text-3xl">{t("featuresTitle")}</h2>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {features.map(({ title, desc, icon: Icon, bg, color }) => (
            <article key={title} className="card-toy-sm flex items-start gap-3 p-4">
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-ink ${bg}`}>
                <Icon className={`h-5 w-5 ${color}`} aria-hidden />
              </span>
              <div>
                <h3 className="font-display text-base font-bold text-ink">{title}</h3>
                <p className="mt-0.5 text-sm font-semibold leading-relaxed text-ink/75">{desc}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* For organizations, NGOs, trainers, event hosts */}
      <section className="mx-auto max-w-3xl px-5 pb-10">
        <div className="card-toy relative overflow-hidden bg-surface p-6">
          <span className="inline-flex items-center gap-2 rounded-full border-[3px] border-ink bg-mint/20 px-3 py-1 text-xs font-extrabold text-ink shadow-toy-sm">
            <Building2 className="h-4 w-4 text-mint" aria-hidden />
            {t("forOrgsBadge")}
          </span>
          <h2 className="mt-4 font-display text-2xl font-bold text-ink">{t("forOrgsTitle")}</h2>
          <p className="mt-2 text-sm font-semibold leading-relaxed text-ink/75">{t("forOrgsText")}</p>
          <ul className="mt-4 space-y-2">
            {orgPoints.map((p) => (
              <li key={p} className="flex items-start gap-2 text-sm font-semibold text-ink">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-mint" aria-hidden />
                <span>{p}</span>
              </li>
            ))}
          </ul>
          <Link
            href="/register?type=org"
            className="mt-5 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-[3px] border-ink bg-mint px-5 py-3 font-display text-base font-bold text-white shadow-toy transition-all hover:brightness-95 active:translate-y-[3px] active:shadow-none"
          >
            {t("forOrgsCta")}
            <ArrowRight className="h-5 w-5 rtl:rotate-180" aria-hidden />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="mx-auto max-w-3xl px-5 pb-10 text-center">
        <div className="card-toy-sm mx-auto mb-4 inline-flex items-center gap-2 px-4 py-2 text-sm font-bold text-ink">
          <ShieldCheck className="h-4 w-4 text-sky" aria-hidden />
          <Link href="/verify" className="underline decoration-2 underline-offset-4 hover:text-sky">
            {t("verifyTitle")}
          </Link>
        </div>
        <p className="mx-auto max-w-md text-xs font-semibold leading-relaxed text-ink/65">{t("landingFooterNote")}</p>
        <nav className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm font-bold text-ink/80">
          <Link href="/login" className="hover:text-sky hover:underline">
            {t("login")}
          </Link>
          <Link href="/register" className="hover:text-sky hover:underline">
            {t("register")}
          </Link>
          <Link href="/register?type=org" className="hover:text-sky hover:underline">
            {t("forOrgsCta")}
          </Link>
          <Link href="/terms" className="hover:text-sky hover:underline">
            {t("termsLink")}
          </Link>
        </nav>
      </footer>
    </main>
  );
}
