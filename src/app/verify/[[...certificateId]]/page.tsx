"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Compass } from "lucide-react";

export default function VerifyIndexPage() {
  const router = useRouter();
  const [code, setCode] = useState("");

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("code");
    if (q) router.replace(`/verify/${encodeURIComponent(q.trim().toUpperCase())}`);
  }, [router]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-6">
      <div className="w-full max-w-sm rounded-3xl border border-hairline bg-surface p-6 text-center">
        <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-white">
          <Compass className="h-5 w-5" aria-hidden />
        </span>
        <h1 className="text-lg font-semibold text-primary">Verify an Earthy certificate</h1>
        <p className="mt-2 text-sm text-secondary">
          Open the link printed on the certificate or enter its code (format: <span className="font-mono">ETH-2027-XXXXXX</span>).
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim()) router.push(`/verify/${encodeURIComponent(code.trim().toUpperCase())}`);
          }}
          className="mt-4 flex flex-col gap-3"
        >
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="ETH-2027-XXXXXX"
            aria-label="Certificate code"
            className="min-h-[48px] w-full rounded-xl border border-hairline bg-surface px-4 text-center font-mono text-sm focus:border-accent focus:outline-none"
          />
          <button type="submit" className="min-h-[48px] rounded-xl bg-accent px-4 text-sm font-medium text-white">
            Verify
          </button>
        </form>
        <Link href="/" className="mt-4 inline-block text-xs text-accent hover:underline">
          ← Earthy
        </Link>
      </div>
    </main>
  );
}
