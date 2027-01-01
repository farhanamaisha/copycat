"use client";

import Image from "next/image";
import { usePublicStats } from "@/hooks/usePublicStats";

export function AuthBrandPanel() {
  const stats = usePublicStats();

  return (
    <div className="relative hidden lg:flex lg:w-1/2 flex-col items-center justify-center overflow-hidden bg-[#050508] px-12">
      {/* Mesh background */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute -top-40 -left-20 h-[480px] w-[480px] rounded-full bg-[#4f9fff] opacity-[0.14] blur-[90px] animate-[drift_12s_ease-in-out_infinite_alternate]" />
        <div className="absolute bottom-[-120px] right-[-60px] h-[420px] w-[420px] rounded-full bg-[#a78bfa] opacity-[0.14] blur-[90px] animate-[drift_12s_ease-in-out_infinite_alternate_-4s]" />
        <div className="absolute top-1/3 left-1/2 h-[320px] w-[320px] -translate-x-1/2 rounded-full bg-[#22d3ee] opacity-[0.1] blur-[90px] animate-[drift_12s_ease-in-out_infinite_alternate_-8s]" />
      </div>

      <div className="relative z-10 flex flex-col items-center text-center max-w-sm">
        <Image
          src="/copycat-logo-transparent.png"
          alt="Copy Cat"
          width={768}
          height={512}
          priority
          className="mb-8 h-auto w-full max-w-[300px] rounded-2xl shadow-[0_12px_48px_rgba(167,139,250,0.2)]"
        />
        <p className="mb-10 text-[15px] leading-relaxed text-white/55">
          Your AI. Your Clone. Your World. Sign in to keep training your
          Clone, or create one in seconds.
        </p>

        <div className="flex w-full gap-px overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.08]">
          <BrandStat
            num={stats?.activeClones.toLocaleString() ?? ""}
            label="CLONES ACTIVE"
            color="text-[#4f9fff]"
          />
          <BrandStat
            num={stats?.clowdersFormed.toLocaleString() ?? ""}
            label="CLOWDERS"
            color="text-[#a78bfa]"
          />
        </div>
      </div>
    </div>
  );
}

function BrandStat({
  num,
  label,
  color,
}: {
  num: string;
  label: string;
  color: string;
}) {
  return (
    <div className="flex-1 bg-[#0a0a0f] px-3 py-4 text-center">
      <div className={`text-lg font-bold tracking-tight ${color}`}>{num}</div>
      <div className="mt-1 text-[10px] tracking-wide text-white/30">
        {label}
      </div>
    </div>
  );
}
