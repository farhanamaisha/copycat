"use client";

import { useEffect, useState } from "react";
import {
  getMyClone,
  getTrainingSessions,
  type CloneData,
  type TrainingSession,
} from "@/services/api/training.api";
import { cn, formatRelativeTime } from "@/lib/utils";

const TABS = ["Overview", "Traits", "Training history"] as const;
type Tab = (typeof TABS)[number];

const TRAIT_COLORS = ["#4f9fff", "#a78bfa", "#22d3ee", "#34d399", "#fbbf24", "#f87171"];

export default function PersonalityPage() {
  const [tab, setTab] = useState<Tab>("Overview");
  const [clone, setClone] = useState<CloneData | null>(null);
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    void Promise.all([getMyClone(), getTrainingSessions()])
      .then(([cloneResult, trainingResult]) => {
        if (!active) return;
        if (!cloneResult.success || !trainingResult.success) {
          throw new Error("The backend could not load clone training data.");
        }

        setClone(cloneResult.data);
        setSessions(trainingResult.data);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Could not load clone personality data.",
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  if (isLoading) {
    return (
      <div className="px-3 py-8 text-center text-sm text-white/40 sm:px-6 sm:py-10">
        Loading clone personality...
      </div>
    );
  }

  if (error || !clone) {
    return (
      <div className="mx-auto w-full max-w-[960px] px-3 py-8 text-center sm:px-6 sm:py-10">
        <p role="alert" className="mb-4 text-sm text-red-400">
          {error ?? "Clone personality data is unavailable."}
        </p>
        <button
          onClick={() => {
            setError(null);
            setIsLoading(true);
            setReloadKey((value) => value + 1);
          }}
          className="rounded-lg border border-white/[0.1] px-4 py-2 text-sm text-white/70 hover:bg-white/[0.05]"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[960px] px-3 py-4 sm:px-6 sm:py-6">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            {clone.name}&apos;s Personality
          </h1>
          <p className="mt-1 text-[13px] text-white/40">
            {clone.trainingCount} training sessions · Level {clone.level}
          </p>
        </div>
        <div className="flex gap-2">
          <Metric label="Accuracy" value={`${clone.accuracyPercent}%`} color="#4f9fff" />
          <Metric label="Trait confidence" value={`${clone.confidenceScore}%`} color="#a78bfa" />
        </div>
      </header>

      <nav className="mb-6 flex w-fit items-center gap-1 rounded-xl border border-white/[0.07] bg-white/[0.03] p-1">
        {TABS.map((item) => (
          <button
            key={item}
            onClick={() => setTab(item)}
            className={cn(
              "rounded-[8px] px-4 py-1.5 text-[13px] font-medium transition-all",
              tab === item
                ? "bg-[#4f9fff]/15 text-[#4f9fff]"
                : "text-white/40 hover:text-white/70",
            )}
          >
            {item}
          </button>
        ))}
      </nav>

      {tab === "Overview" && (
        <section className="space-y-5">
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[13px] font-semibold text-white">Training progress</h2>
              <span className="text-[12px] text-[#4f9fff]">{clone.personalityProgress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#4f9fff] to-[#a78bfa]"
                style={{ width: `${clone.personalityProgress}%` }}
              />
            </div>
            <p className="mt-3 text-[12px] text-white/40">
              {clone.isReady
                ? "Your Clone meets the current training readiness threshold."
                : "Continue adding high-quality training responses to improve confidence."}
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6">
            <h2 className="mb-4 text-[13px] font-semibold text-white">Current traits</h2>
            {clone.traits.length === 0 ? (
              <p className="text-[12px] text-white/40">
                No personality traits have been learned yet. Train your Clone to build this profile.
              </p>
            ) : (
              <div className="space-y-4">
                {clone.traits.slice(0, 5).map((trait, index) => (
                  <TraitRow
                    key={trait.id}
                    name={trait.name}
                    value={trait.value}
                    confidence={trait.confidence ?? clone.confidenceScore}
                    color={TRAIT_COLORS[index % TRAIT_COLORS.length]}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {tab === "Traits" && (
        <section className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6">
          <h2 className="mb-5 text-[13px] font-semibold text-white">Learned personality traits</h2>
          {clone.traits.length === 0 ? (
            <p className="text-[12px] text-white/40">
              No traits have been recorded yet. Submit a training response to begin.
            </p>
          ) : (
            <div className="space-y-5">
              {clone.traits.map((trait, index) => (
                <TraitRow
                  key={trait.id}
                  name={trait.name}
                  value={trait.value}
                  confidence={trait.confidence ?? clone.confidenceScore}
                  color={TRAIT_COLORS[index % TRAIT_COLORS.length]}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {tab === "Training history" && (
        <section className="space-y-3">
          {sessions.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-8 text-center text-[13px] text-white/40">
              No training sessions are recorded yet.
            </div>
          ) : (
            sessions.map((session) => <TrainingSessionCard key={session.id} session={session} />)
          )}
        </section>
      )}
    </main>
  );
}

function Metric({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-2 text-center">
      <p className="text-[20px] font-bold" style={{ color }}>{value}</p>
      <p className="text-[10px] text-white/35">{label}</p>
    </div>
  );
}

function TraitRow({
  name,
  value,
  confidence,
  color,
}: {
  name: string;
  value: number;
  confidence: number;
  color: string;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[13px] font-medium text-white/80">{name}</span>
        <span className="text-[11px] text-white/40">
          {value} · {confidence}% confidence
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
        <div
          className="h-full rounded-full"
          style={{ width: `${Math.min(100, Math.max(0, value))}%`, background: color }}
        />
      </div>
    </div>
  );
}

function TrainingSessionCard({ session }: { session: TrainingSession }) {
  return (
    <article className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
      <div className="mb-2 flex items-start justify-between gap-3">
        <p className="text-[12px] font-medium leading-snug text-white/70">{session.prompt}</p>
        <span className="shrink-0 text-[11px] capitalize text-white/40">{session.quality}</span>
      </div>
      <p className="text-[12px] leading-relaxed text-white/45">{session.userResponse}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {Object.entries(session.traitDeltas).map(([trait, delta]) => (
          <span key={trait} className="text-[10px] text-white/40">
            {trait} {delta > 0 ? `+${delta}` : delta}
          </span>
        ))}
        <span className="ml-auto text-[10px] text-white/25">
          {formatRelativeTime(session.createdAt)}
        </span>
      </div>
    </article>
  );
}
