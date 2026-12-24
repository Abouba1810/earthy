"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { FloatingNavigation } from "@/components/navigation/FloatingNavigation";
import { LoadingState } from "@/components/ui/Feedback";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { session, authLoading, profile, t } = useApp();
  const router = useRouter();

  useEffect(() => {
    if (!authLoading && !session) router.replace("/login");
  }, [authLoading, session, router]);

  if (authLoading || !session) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-canvas">
        <LoadingState label={t("loading")} />
      </main>
    );
  }

  return (
    <div className="min-h-dvh bg-canvas pb-28">
      {profile?.is_suspended && (
        <div className="bg-red-600 px-4 py-2 text-center text-sm font-medium text-white" role="alert">
          {t("suspendAccount")}
        </div>
      )}
      {children}
      <FloatingNavigation />
    </div>
  );
}
