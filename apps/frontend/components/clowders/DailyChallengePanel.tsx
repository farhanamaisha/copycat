"use client";

import { useEffect, useMemo, useState } from "react";
import { Avatar } from "@/components/common/Avatar";
import { useAuth } from "@/contexts/AuthContext";
import { cn, formatRelativeTime } from "@/lib/utils";
import {
  generateChallengeCloneDraft,
  getClowderChallengeHistory,
  getClowderChallengeLeaderboard,
  getTodayClowderChallenge,
  saveChallengeSubmission,
  toggleChallengeHelpful,
  toggleChallengeReaction,
  updateTodayClowderChallenge,
  type ChallengeCategory,
  type ChallengeHistoryItem,
  type ChallengeLeaderboardResponse,
  type ChallengeSubmission,
  type ChallengeSubmissionSource,
  type TodayChallengeResponse,
} from "@/services/api/clowder-challenge.api";

const REACTION_CHOICES = ["❤️", "🔥", "😂", "👏", "🐱"];

const CATEGORY_LABELS: Record<ChallengeCategory, string> = {
  CREATIVE: "Creative",
  BRAIN_TEASER: "Brain Teaser",
  OPINION: "Opinion",
  HELPING: "Helping",
  TRIVIA: "Trivia",
  CLONE_CHALLENGE: "Clone Challenge",
};

function formatCountdown(milliseconds: number) {
  if (milliseconds <= 0) return "Challenge ended";

  const totalMinutes = Math.floor(milliseconds / 60_000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;

  return days > 0
    ? `${days}d ${hours}h remaining`
    : `${String(hours).padStart(2, "0")}h ${String(minutes).padStart(2, "0")}m remaining`;
}

export function DailyChallengePanel({
  slug,
  isAdmin = false,
}: {
  slug: string;
  isAdmin?: boolean;
}) {
  const { user } = useAuth();
  const [today, setToday] = useState<TodayChallengeResponse | null>(null);
  const [leaderboard, setLeaderboard] =
    useState<ChallengeLeaderboardResponse | null>(null);
  const [history, setHistory] = useState<ChallengeHistoryItem[]>([]);
  const [period, setPeriod] = useState<"weekly" | "all-time">("weekly");
  const [sortBy, setSortBy] = useState<"newest" | "helpful" | "reactions">(
    "newest",
  );
  const [loading, setLoading] = useState(true);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [answer, setAnswer] = useState("");
  const [answerSource, setAnswerSource] =
    useState<ChallengeSubmissionSource>("HUMAN");
  const [cloneDraftId, setCloneDraftId] = useState<string | undefined>();
  const [generatingClone, setGeneratingClone] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [editing, setEditing] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [expandedSubmission, setExpandedSubmission] = useState<string | null>(
    null,
  );
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [editingChallenge, setEditingChallenge] = useState(false);
  const [savingChallenge, setSavingChallenge] = useState(false);
  const [challengeTitle, setChallengeTitle] = useState("");
  const [challengeDescription, setChallengeDescription] = useState("");
  const [challengeCategory, setChallengeCategory] =
    useState<ChallengeCategory>("CREATIVE");
  const [challengeWords, setChallengeWords] = useState("");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let active = true;

    async function loadChallenge() {
      try {
        const todayResult = await getTodayClowderChallenge(slug);
        if (!active) return;

        setToday(todayResult);
        setAnswer(todayResult.mySubmission?.content ?? "");
        setAnswerSource(todayResult.mySubmission?.source ?? "HUMAN");
        setEditing(!todayResult.mySubmission);
        setChallengeTitle(todayResult.challenge.title);
        setChallengeDescription(todayResult.challenge.description);
        setChallengeCategory(todayResult.challenge.category);
        setChallengeWords(todayResult.challenge.requiredWords.join(", "));
        getClowderChallengeHistory(slug)
          .then((historyResult) => {
            if (active) {
              setHistory(historyResult);
              setHistoryError(null);
            }
          })
          .catch((historyLoadError: unknown) => {
            if (active) {
              setHistoryError(
                historyLoadError instanceof Error
                  ? historyLoadError.message
                  : "Could not load challenge history.",
              );
            }
          });
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load the daily challenge.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadChallenge();
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    let active = true;
    getClowderChallengeLeaderboard(slug, period)
      .then((result) => {
        if (active) setLeaderboard(result);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load the Clowder leaderboard.",
          );
        }
      })
      .finally(() => {
        if (active) setLeaderboardLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, period]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const sortedSubmissions = useMemo(() => {
    const submissions = [...(today?.submissions ?? [])];
    if (sortBy === "helpful") {
      return submissions.sort(
        (left, right) =>
          right.helpfulCount - left.helpfulCount ||
          Date.parse(right.updatedAt) - Date.parse(left.updatedAt),
      );
    }
    if (sortBy === "reactions") {
      return submissions.sort(
        (left, right) =>
          right.reactions.reduce((sum, reaction) => sum + reaction.count, 0) -
            left.reactions.reduce(
              (sum, reaction) => sum + reaction.count,
              0,
            ) ||
          Date.parse(right.updatedAt) - Date.parse(left.updatedAt),
      );
    }
    return submissions.sort(
      (left, right) =>
        Date.parse(right.updatedAt) - Date.parse(left.updatedAt),
    );
  }, [today?.submissions, sortBy]);

  async function handleGenerateCloneDraft() {
    if (!today || generatingClone) return;

    setGeneratingClone(true);
    setSubmissionError(null);
    setSuccessMessage(null);

    try {
      const draft = await generateChallengeCloneDraft(
        slug,
        today.challenge.id,
      );
      setAnswer(draft.content);
      setAnswerSource("CLONE");
      setCloneDraftId(draft.id);
      setPreview(false);
      setEditing(true);
    } catch (generateError) {
      setSubmissionError(
        generateError instanceof Error
          ? generateError.message
          : "Could not generate a Clone answer.",
      );
    } finally {
      setGeneratingClone(false);
    }
  }

  async function handleSaveChallenge(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isAdmin || savingChallenge) return;

    setSavingChallenge(true);
    setError(null);
    try {
      const updated = await updateTodayClowderChallenge(slug, {
        title: challengeTitle,
        description: challengeDescription,
        category: challengeCategory,
        requiredWords: challengeWords
          .split(",")
          .map((word) => word.trim())
          .filter(Boolean),
      });
      setToday(updated);
      setChallengeTitle(updated.challenge.title);
      setChallengeDescription(updated.challenge.description);
      setChallengeCategory(updated.challenge.category);
      setChallengeWords(updated.challenge.requiredWords.join(", "));
      setEditingChallenge(false);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Could not update today's challenge.",
      );
    } finally {
      setSavingChallenge(false);
    }
  }

  async function handleSubmit() {
    if (!today || submitting || !answer.trim()) return;

    setSubmitting(true);
    setSubmissionError(null);
    setSuccessMessage(null);

    try {
      const result = await saveChallengeSubmission(
        slug,
        today.challenge.id,
        {
          content: answer,
          source: answerSource,
          cloneDraftId,
        },
      );
      setToday((current) =>
        current
          ? {
              ...current,
              mySubmission: result.submission,
              submissions: [
                result.submission,
                ...current.submissions.filter(
                  (submission) =>
                    submission.id !== result.submission.id,
                ),
              ],
              challenge: {
                ...current.challenge,
                participationCount: current.challenge.participationCount + (
                  current.mySubmission ? 0 : 1
                ),
                completedCount: current.challenge.completedCount + (
                  current.mySubmission ? 0 : 1
                ),
                participationPercent: current.stats.membersCount
                  ? Math.round(
                      ((current.stats.participantsCount +
                        (current.mySubmission ? 0 : 1)) /
                        current.stats.membersCount) *
                        100,
                    )
                  : 0,
              },
              stats: {
                ...current.stats,
                participantsCount:
                  current.stats.participantsCount +
                  (current.mySubmission ? 0 : 1),
                completionPercent: current.stats.membersCount
                  ? Math.round(
                      ((current.stats.participantsCount +
                        (current.mySubmission ? 0 : 1)) /
                        current.stats.membersCount) *
                        100,
                    )
                  : 0,
              },
            }
          : current,
      );
      setSuccessMessage(
        result.xpEarned > 0
          ? `Challenge completed — you earned ${result.xpEarned} XP!`
          : "Your challenge answer was updated.",
      );
      setEditing(false);
      setCloneDraftId(undefined);
      const updatedLeaderboard = await getClowderChallengeLeaderboard(
        slug,
        period,
      );
      setLeaderboard(updatedLeaderboard);
    } catch (submitError) {
      setSubmissionError(
        submitError instanceof Error
          ? submitError.message
          : "Could not save your challenge answer.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleHelpful(submission: ChallengeSubmission) {
    if (!today || pendingAction || submission.userId === user?.id) {
      return;
    }

    setPendingAction(submission.id);
    try {
      const result = await toggleChallengeHelpful(
        slug,
        today.challenge.id,
        submission.id,
      );
      setToday((current) =>
        current
          ? {
              ...current,
              submissions: current.submissions.map((item) =>
                item.id === submission.id
                  ? {
                      ...item,
                      helpfulCount: result.helpfulCount,
                      hasMarkedHelpful: result.helpful,
                    }
                  : item,
              ),
            }
          : current,
      );
      if (result.xpAwarded) {
        const updatedLeaderboard = await getClowderChallengeLeaderboard(
          slug,
          period,
        );
        setLeaderboard(updatedLeaderboard);
      }
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "Could not update the helpful vote.",
      );
    } finally {
      setPendingAction(null);
    }
  }

  async function handleReaction(
    submission: ChallengeSubmission,
    type: string,
  ) {
    if (!today || pendingAction) return;

    setPendingAction(submission.id);
    try {
      const result = await toggleChallengeReaction(
        slug,
        today.challenge.id,
        submission.id,
        type,
      );
      setToday((current) =>
        current
          ? {
              ...current,
              submissions: current.submissions.map((item) =>
                item.id === submission.id
                  ? {
                      ...item,
                      reactions: result.reactions.map((reaction) => ({
                        ...reaction,
                        hasReacted:
                          reaction.type === type
                            ? result.reacted
                            : item.reactions.find(
                                (existing) =>
                                  existing.type === reaction.type,
                              )?.hasReacted ?? false,
                      })),
                    }
                  : item,
              ),
            }
          : current,
      );
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "Could not react to this answer.",
      );
    } finally {
      setPendingAction(null);
    }
  }

  if (loading) {
    return (
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.8fr)_minmax(280px,1fr)]">
        <div className="h-80 animate-pulse rounded-3xl border border-white/[0.08] bg-white/[0.03]" />
        <div className="h-80 animate-pulse rounded-3xl border border-white/[0.08] bg-white/[0.03]" />
      </div>
    );
  }

  if (error && !today) {
    return (
      <div className="rounded-2xl border border-red-400/20 bg-red-400/[0.05] p-5 text-sm text-red-300">
        {error}
      </div>
    );
  }

  if (!today) return null;

  const { challenge } = today;
  const expired =
    challenge.isExpired || Date.parse(challenge.expiresAt) <= now;
  const remaining = Date.parse(challenge.expiresAt) - now;
  const mySubmission = today.mySubmission;
  const currentUserId = user?.id;
  const mostHelpful =
    leaderboard?.mostHelpful.filter((member) => member.helpfulVotes > 0) ?? [];
  const answerLength = answer.length;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.8fr)_minmax(280px,1fr)]">
      <div className="min-w-0 space-y-5">
        {error && (
          <p
            role="alert"
            className="rounded-xl border border-red-400/20 bg-red-400/[0.05] px-4 py-3 text-xs text-red-300"
          >
            {error}
          </p>
        )}
        <section className="relative overflow-hidden rounded-3xl border border-[#a78bfa]/20 bg-gradient-to-br from-[#a78bfa]/15 via-[#4f9fff]/[0.08] to-[#fbbf24]/[0.07] p-5 shadow-[0_20px_60px_rgba(0,0,0,0.2)] sm:p-7">
          <div className="pointer-events-none absolute -right-10 -top-14 text-[140px] opacity-[0.07]">
            🐾
          </div>
          <div className="relative">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="rounded-full border border-[#c4b5fd]/20 bg-[#a78bfa]/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#c4b5fd]">
                {CATEGORY_LABELS[challenge.category]} Challenge
              </span>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fbbf24]/10 px-3 py-1 text-xs font-semibold text-[#fbbf24]">
                  ✦ +{challenge.xpReward} XP
                </span>
                {isAdmin && !expired && (
                  <button
                    type="button"
                    onClick={() => setEditingChallenge((value) => !value)}
                    className="rounded-lg border border-white/[0.12] px-2.5 py-1.5 text-[10px] font-semibold text-white/65 transition hover:bg-white/[0.06]"
                  >
                    {editingChallenge ? "Close editor" : "Manage challenge"}
                  </button>
                )}
              </div>
            </div>

            <h2 className="mt-5 max-w-2xl text-2xl font-bold leading-tight text-white sm:text-3xl">
              {challenge.title}
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-white/65">
              {challenge.description}
            </p>

            {challenge.requiredWords.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="w-full text-[11px] font-semibold uppercase tracking-wide text-white/40">
                  Required words
                </span>
                {challenge.requiredWords.map((word) => (
                  <span
                    key={word}
                    className="rounded-full border border-white/[0.12] bg-[#080811]/30 px-3 py-1 text-xs text-white/80"
                  >
                    {word}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-6 grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 sm:grid-cols-3">
              <ChallengeMetric
                label="Members joined in"
                value={`${challenge.participationCount} / ${today.stats.membersCount}`}
              />
              <ChallengeMetric
                label="Participation"
                value={`${today.stats.completionPercent}%`}
              />
              <ChallengeMetric
                label="Time left"
                value={formatCountdown(remaining)}
                className="col-span-2 sm:col-span-1"
              />
            </div>

            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-black/20">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#a78bfa] to-[#4f9fff] transition-[width] duration-700"
                style={{
                  width: `${Math.min(100, challenge.participationPercent)}%`,
                }}
              />
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-white/45">
              <span>
                {new Date(challenge.challengeDate).toLocaleDateString(
                  undefined,
                  { weekday: "long", month: "long", day: "numeric" },
                )}
              </span>
              <span>
                {expired
                  ? "This challenge has ended"
                  : "A new mission arrives each day"}
              </span>
            </div>
          </div>
        </section>

        {editingChallenge && isAdmin && (
          <form
            onSubmit={handleSaveChallenge}
            className="rounded-2xl border border-[#a78bfa]/20 bg-white/[0.03] p-5"
          >
            <h3 className="text-sm font-bold text-white">
              Manage today&apos;s challenge
            </h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-xs text-white/55">
                Title
                <input
                  value={challengeTitle}
                  onChange={(event) => setChallengeTitle(event.target.value)}
                  maxLength={100}
                  required
                  className="mt-1.5 w-full rounded-lg border border-white/[0.1] bg-black/15 px-3 py-2 text-sm text-white outline-none focus:border-[#a78bfa]/40"
                />
              </label>
              <label className="text-xs text-white/55">
                Category
                <select
                  value={challengeCategory}
                  onChange={(event) =>
                    setChallengeCategory(
                      event.target.value as ChallengeCategory,
                    )
                  }
                  className="mt-1.5 w-full rounded-lg border border-white/[0.1] bg-[#10101a] px-3 py-2 text-sm text-white outline-none"
                >
                  {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs text-white/55 sm:col-span-2">
                Instructions
                <textarea
                  value={challengeDescription}
                  onChange={(event) =>
                    setChallengeDescription(event.target.value)
                  }
                  maxLength={1000}
                  rows={3}
                  required
                  className="mt-1.5 w-full resize-y rounded-lg border border-white/[0.1] bg-black/15 px-3 py-2 text-sm text-white outline-none focus:border-[#a78bfa]/40"
                />
              </label>
              <label className="text-xs text-white/55 sm:col-span-2">
                Required words, comma-separated
                <input
                  value={challengeWords}
                  onChange={(event) => setChallengeWords(event.target.value)}
                  placeholder="Optional"
                  className="mt-1.5 w-full rounded-lg border border-white/[0.1] bg-black/15 px-3 py-2 text-sm text-white outline-none focus:border-[#a78bfa]/40"
                />
              </label>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setChallengeTitle(challenge.title);
                  setChallengeDescription(challenge.description);
                  setChallengeCategory(challenge.category);
                  setChallengeWords(challenge.requiredWords.join(", "));
                  setEditingChallenge(false);
                }}
                className="rounded-lg px-3 py-2 text-xs text-white/50 hover:bg-white/[0.05]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  savingChallenge ||
                  !challengeTitle.trim() ||
                  !challengeDescription.trim()
                }
                className="rounded-lg bg-[#a78bfa]/20 px-4 py-2 text-xs font-bold text-[#d0c4ff] transition hover:bg-[#a78bfa]/30 disabled:cursor-wait disabled:opacity-50"
              >
                {savingChallenge ? "Saving…" : "Save challenge"}
              </button>
            </div>
          </form>
        )}

        {mySubmission && !editing && (
          <section className="rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.05] p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold text-emerald-200">
                  {successMessage || "Challenge completed!"}
                </h3>
                <p className="mt-1 text-xs text-white/50">
                  {mySubmission.source === "CLONE"
                    ? "Submitted as an AI Clone answer."
                    : "Your answer is saved and visible to Clowder members."}
                </p>
              </div>
              {!expired && (
                <button
                  type="button"
                  onClick={() => {
                    setAnswer(mySubmission.content);
                    setAnswerSource(mySubmission.source);
                    setEditing(true);
                    setSuccessMessage(null);
                  }}
                  className="rounded-lg border border-white/[0.12] px-3 py-1.5 text-xs font-semibold text-white/75 transition hover:bg-white/[0.06]"
                >
                  Edit answer
                </button>
              )}
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-white/75">
              {mySubmission.content}
            </p>
          </section>
        )}

        {(!mySubmission || editing) && !expired && (
          <section className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5 shadow-[0_12px_36px_rgba(0,0,0,0.15)] sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-white">Your submission</h3>
                <p className="mt-1 text-xs text-white/45">
                  Share an answer, earn XP, and help your Clowder grow.
                </p>
              </div>
              <span className="rounded-lg bg-[#fbbf24]/10 px-2.5 py-1 text-xs font-semibold text-[#fbbf24]">
                +{challenge.xpReward} XP
              </span>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  if (answerSource === "CLONE") {
                    setAnswer("");
                    setCloneDraftId(undefined);
                  }
                  setAnswerSource("HUMAN");
                  setSubmissionError(null);
                }}
                className={cn(
                  "rounded-lg px-3 py-2 text-xs font-semibold transition",
                  answerSource === "HUMAN"
                    ? "bg-[#a78bfa]/15 text-[#c4b5fd]"
                    : "text-white/45 hover:bg-white/[0.05]",
                )}
              >
                My Answer
              </button>
              <button
                type="button"
                onClick={() => {
                  setAnswerSource("CLONE");
                  setSubmissionError(null);
                }}
                className={cn(
                  "rounded-lg px-3 py-2 text-xs font-semibold transition",
                  answerSource === "CLONE"
                    ? "bg-[#4f9fff]/15 text-[#83bdff]"
                    : "text-white/45 hover:bg-white/[0.05]",
                )}
              >
                Ask My Clone
              </button>
            </div>

            {answerSource === "CLONE" && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#4f9fff]/15 bg-[#4f9fff]/[0.05] p-3">
                <p className="text-xs text-[#b8d8ff]/80">
                  Your Clone will draft an answer using its learned traits. Review it before submitting.
                </p>
                <button
                  type="button"
                  onClick={() => void handleGenerateCloneDraft()}
                  disabled={generatingClone}
                  className="rounded-lg bg-[#4f9fff]/15 px-3 py-2 text-xs font-semibold text-[#83bdff] transition hover:bg-[#4f9fff]/25 disabled:cursor-wait disabled:opacity-50"
                >
                  {generatingClone ? "Generating…" : "Generate Clone Answer"}
                </button>
              </div>
            )}

            {answerSource === "CLONE" && cloneDraftId && (
              <p className="mt-3 text-[11px] font-semibold text-[#83bdff]">
                AI Clone draft · Review and edit before you submit
              </p>
            )}

            {preview ? (
              <div className="mt-4 min-h-36 whitespace-pre-wrap rounded-xl border border-white/[0.08] bg-black/15 p-4 text-sm leading-6 text-white/75">
                {answer || "Your preview will appear here."}
              </div>
            ) : (
              <textarea
                value={answer}
                onChange={(event) => {
                  setAnswer(event.target.value);
                  setSubmissionError(null);
                }}
                maxLength={2000}
                rows={6}
                placeholder="Write your answer here. Make it thoughtful, creative, and kind…"
                className="mt-4 min-h-36 w-full resize-y rounded-xl border border-white/[0.1] bg-black/15 p-4 text-sm leading-6 text-white outline-none transition placeholder:text-white/25 focus:border-[#a78bfa]/40"
              />
            )}

            <div className="mt-2 flex items-center justify-between text-[11px] text-white/35">
              <span>
                {answerSource === "CLONE" && !cloneDraftId
                  ? "Generate a draft before submitting as your Clone."
                  : "Your answer can be edited until the challenge expires."}
              </span>
              <span className={answerLength > 1900 ? "text-amber-300" : ""}>
                {answerLength}/2000
              </span>
            </div>

            {submissionError && (
              <p role="alert" className="mt-3 text-xs text-red-300">
                {submissionError}
              </p>
            )}

            <div className="mt-4 flex flex-wrap justify-end gap-2">
              {mySubmission && (
                <button
                  type="button"
                  onClick={() => {
                    setAnswer(mySubmission.content);
                    setAnswerSource(mySubmission.source);
                    setCloneDraftId(undefined);
                    setEditing(false);
                  }}
                  className="rounded-lg px-3 py-2 text-xs text-white/45 transition hover:bg-white/[0.05] hover:text-white/75"
                >
                  Cancel
                </button>
              )}
              <button
                type="button"
                onClick={() => setPreview((value) => !value)}
                className="rounded-lg border border-white/[0.1] px-3 py-2 text-xs font-semibold text-white/65 transition hover:bg-white/[0.05]"
              >
                {preview ? "Edit" : "Preview"}
              </button>
              <button
                type="button"
                onClick={() => void handleSubmit()}
                disabled={
                  submitting ||
                  !answer.trim() ||
                  answerLength > 2000 ||
                  (answerSource === "CLONE" &&
                    !cloneDraftId &&
                    mySubmission?.source !== "CLONE")
                }
                className="rounded-lg bg-gradient-to-r from-[#8b72e8] to-[#5c8fe8] px-4 py-2 text-xs font-bold text-white shadow-[0_6px_18px_rgba(124,109,250,0.18)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {submitting
                  ? "Saving…"
                  : mySubmission
                    ? "Update submission"
                    : "Submit challenge"}
              </button>
            </div>
          </section>
        )}

        {expired && (
          <section className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5">
            <h3 className="font-semibold text-white">Challenge closed</h3>
            <p className="mt-1 text-sm text-white/50">
              Today’s challenge has expired. You can still browse its answers and previous challenges below.
            </p>
          </section>
        )}

        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-white">Community answers</h3>
              <p className="mt-1 text-xs text-white/45">
                Learn from your Clowder and mark answers that helped.
              </p>
            </div>
            <label className="text-xs text-white/45">
              Sort{" "}
              <select
                value={sortBy}
                onChange={(event) =>
                  setSortBy(
                    event.target.value as "newest" | "helpful" | "reactions",
                  )
                }
                className="ml-1 rounded-lg border border-white/[0.1] bg-[#10101a] px-2 py-1.5 text-xs text-white/75 outline-none"
              >
                <option value="newest">Newest</option>
                <option value="helpful">Most helpful</option>
                <option value="reactions">Most reactions</option>
              </select>
            </label>
          </div>

          {sortedSubmissions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/[0.12] p-8 text-center">
              <p className="text-3xl">🐾</p>
              <p className="mt-2 text-sm font-semibold text-white/70">
                Be the first to answer
              </p>
              <p className="mt-1 text-xs text-white/40">
                Your Clowder’s ideas start with one submission.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {sortedSubmissions.map((submission) => (
                <SubmissionCard
                  key={submission.id}
                  submission={submission}
                  isOwn={submission.userId === currentUserId}
                  expired={expired}
                  pending={pendingAction === submission.id}
                  expanded={expandedSubmission === submission.id}
                  onToggleExpand={() =>
                    setExpandedSubmission((current) =>
                      current === submission.id ? null : submission.id,
                    )
                  }
                  onHelpful={() => void handleHelpful(submission)}
                  onReaction={(type) =>
                    void handleReaction(submission, type)
                  }
                />
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-white/[0.08] bg-white/[0.025]">
          <button
            type="button"
            onClick={() => setShowHistory((value) => !value)}
            className="flex w-full items-center justify-between gap-3 p-4 text-left"
          >
            <span>
              <span className="block text-sm font-semibold text-white">
                Challenge history
              </span>
              <span className="mt-1 block text-xs text-white/40">
                Browse previous missions and member answers
              </span>
            </span>
            <span className="text-lg text-white/40">
              {showHistory ? "−" : "+"}
            </span>
          </button>
          {showHistory && (
            <div className="space-y-3 border-t border-white/[0.06] p-4">
              {historyError && (
                <p role="alert" className="text-xs text-red-300">
                  {historyError}
                </p>
              )}
              {history.length === 0 ? (
                <p className="text-xs text-white/40">
                  Previous challenges will appear here after today’s mission ends.
                </p>
              ) : (
                history.map((item) => (
                  <details
                    key={item.id}
                    className="rounded-xl border border-white/[0.07] bg-black/10 p-3"
                  >
                    <summary className="cursor-pointer list-none">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[#c4b5fd]">
                        {CATEGORY_LABELS[item.category]}
                      </span>
                      <span className="ml-2 text-sm font-semibold text-white/80">
                        {item.title}
                      </span>
                      <span className="float-right text-[11px] text-white/35">
                        {item.participationCount} answers
                      </span>
                    </summary>
                    <p className="mt-2 text-xs leading-5 text-white/50">
                      {item.description}
                    </p>
                    <div className="mt-3 space-y-2">
                      {item.submissions.length === 0 ? (
                        <p className="text-xs text-white/35">
                          No submissions were saved for this challenge.
                        </p>
                      ) : (
                        item.submissions.map((submission) => (
                          <div
                            key={submission.id}
                            className="rounded-lg bg-white/[0.03] p-3"
                          >
                            <p className="text-[11px] font-semibold text-white/65">
                              {submission.author.displayName}
                              {submission.source === "CLONE" && (
                                <span className="ml-2 rounded-full bg-[#4f9fff]/10 px-2 py-0.5 text-[9px] text-[#83bdff]">
                                  AI Clone
                                </span>
                              )}
                            </p>
                            <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-white/55">
                              {submission.content}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </details>
                ))
              )}
            </div>
          )}
        </section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-20">
        <section className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-white">Your progress</h3>
            <span className="text-xl">🐈</span>
          </div>
          {leaderboardLoading ? (
            <div className="mt-4 h-24 animate-pulse rounded-xl bg-white/[0.04]" />
          ) : leaderboard ? (
            <>
              <div className="mt-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-white/40">Current rank</p>
                  <p className="mt-1 text-base font-bold text-[#c4b5fd]">
                    {leaderboard.personalProgress.rank}
                  </p>
                </div>
                <p className="text-right">
                  <span className="block text-xl font-bold text-[#fbbf24]">
                    {leaderboard.personalProgress.totalXp}
                  </span>
                  <span className="text-[10px] uppercase tracking-wide text-white/35">
                    Clowder XP
                  </span>
                </p>
              </div>
              {leaderboard.personalProgress.nextRank && (
                <>
                  <div className="mt-4 flex justify-between text-[10px] text-white/40">
                    <span>{leaderboard.personalProgress.rank}</span>
                    <span>{leaderboard.personalProgress.nextRank}</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#a78bfa] to-[#fbbf24] transition-[width] duration-700"
                      style={{
                        width: `${leaderboard.personalProgress.progressPercent}%`,
                      }}
                    />
                  </div>
                  <p className="mt-2 text-[11px] text-white/45">
                    {leaderboard.personalProgress.xpToNextRank} XP to your next rank
                  </p>
                </>
              )}
              <div className="mt-4 grid grid-cols-2 gap-2">
                <MiniStat
                  label="Completed"
                  value={leaderboard.personalProgress.completedChallenges}
                />
                <MiniStat
                  label="Day streak"
                  value={leaderboard.personalProgress.participationStreak}
                />
                <MiniStat
                  label="Helpful votes"
                  value={leaderboard.personalProgress.helpfulVotes}
                />
                <MiniStat
                  label={period === "weekly" ? "This week" : "Earned"}
                  value={leaderboard.personalProgress.periodXp}
                />
              </div>
              <div className="mt-4 border-t border-white/[0.06] pt-3">
                <p className="text-[11px] font-semibold text-white/55">
                  Recent XP activity
                </p>
                {leaderboard.recentXp.length === 0 ? (
                  <p className="mt-2 text-xs text-white/35">
                    Complete a challenge to start earning XP.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {leaderboard.recentXp.slice(0, 4).map((activity) => (
                      <li
                        key={activity.id}
                        className="flex items-start justify-between gap-2 text-[11px]"
                      >
                        <span className="text-white/50">{activity.reason}</span>
                        <span className="shrink-0 font-semibold text-[#fbbf24]">
                          +{activity.amount}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          ) : (
            <p className="mt-3 text-xs text-white/40">
              Progress is temporarily unavailable.
            </p>
          )}
        </section>

        <section
          id="leaderboard"
          className="scroll-mt-24 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-white">Clowder champions</h3>
            <span className="text-lg">🏆</span>
          </div>
          <div className="mt-3 flex rounded-lg bg-black/15 p-1">
            {(["weekly", "all-time"] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setLeaderboardLoading(true);
                  setError(null);
                  setPeriod(value);
                }}
                className={cn(
                  "flex-1 rounded-md py-1.5 text-[11px] font-semibold capitalize transition",
                  period === value
                    ? "bg-[#a78bfa]/15 text-[#c4b5fd]"
                    : "text-white/40 hover:text-white/70",
                )}
              >
                {value === "weekly" ? "This week" : "All time"}
              </button>
            ))}
          </div>

          {leaderboardLoading ? (
            <div className="mt-4 h-36 animate-pulse rounded-xl bg-white/[0.04]" />
          ) : leaderboard && leaderboard.members.length > 0 ? (
            <ol className="mt-3 space-y-1">
              {leaderboard.members.map((member, index) => (
                <li
                  key={member.id}
                  className={cn(
                    "flex items-center gap-2 rounded-lg px-2 py-2",
                    index < 3 ? "bg-white/[0.035]" : "",
                  )}
                >
                  <span
                    className={cn(
                      "w-5 text-center text-xs font-bold",
                      index === 0
                        ? "text-[#fbbf24]"
                        : index === 1
                          ? "text-slate-300"
                          : index === 2
                            ? "text-orange-300"
                            : "text-white/35",
                    )}
                  >
                    {index < 3 ? ["1", "2", "3"][index] : index + 1}
                  </span>
                  <Avatar
                    name={member.displayName}
                    src={member.avatarUrl}
                    size="xs"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-semibold text-white/75">
                      {member.displayName}
                    </p>
                    <p className="text-[9px] text-white/35">{member.rank}</p>
                  </div>
                  <span className="shrink-0 text-[11px] font-semibold text-[#fbbf24]">
                    {member.periodXp} XP
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-4 rounded-lg bg-white/[0.025] p-3 text-xs text-white/40">
              Your members&apos; challenge XP will appear here.
            </p>
          )}
          <a
            href="#leaderboard"
            className="mt-3 inline-block text-[11px] font-semibold text-[#c4b5fd] transition hover:text-white"
          >
            View full leaderboard ↑
          </a>
        </section>

        <section className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
          <h3 className="text-xs font-bold uppercase tracking-wide text-white/55">
            Most helpful
          </h3>
          {mostHelpful.length ? (
            <ol className="mt-3 space-y-2">
              {mostHelpful.slice(0, 3).map((member, index) => (
                <li key={member.id} className="flex items-center gap-2">
                  <span className="w-4 text-center text-[10px] text-white/35">
                    {index + 1}
                  </span>
                  <Avatar
                    name={member.displayName}
                    src={member.avatarUrl}
                    size="xs"
                  />
                  <span className="min-w-0 flex-1 truncate text-[11px] text-white/70">
                    {member.displayName}
                  </span>
                  <span className="text-[10px] text-[#c4b5fd]">
                    {member.helpfulVotes} helpful
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-2 text-xs text-white/35">
              Helpful votes are counted separately from XP.
            </p>
          )}
        </section>
      </aside>
    </div>
  );
}

function ChallengeMetric({
  label,
  value,
  className,
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className={cn("rounded-xl border border-white/[0.08] bg-black/15 p-3", className)}>
      <p className="text-[10px] text-white/40">{label}</p>
      <p className="mt-1 truncate text-xs font-semibold text-white/85">
        {value}
      </p>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-white/[0.035] p-2.5">
      <p className="text-[10px] text-white/40">{label}</p>
      <p className="mt-1 text-sm font-bold text-white/85">{value}</p>
    </div>
  );
}

function SubmissionCard({
  submission,
  isOwn,
  expired,
  pending,
  expanded,
  onToggleExpand,
  onHelpful,
  onReaction,
}: {
  submission: ChallengeSubmission;
  isOwn: boolean;
  expired: boolean;
  pending: boolean;
  expanded: boolean;
  onToggleExpand: () => void;
  onHelpful: () => void;
  onReaction: (type: string) => void;
}) {
  const isLong = submission.content.length > 320;
  const totalReactions = submission.reactions.reduce(
    (sum, reaction) => sum + reaction.count,
    0,
  );

  return (
    <article className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 transition hover:border-[#a78bfa]/20 hover:bg-white/[0.04] sm:p-5">
      <div className="flex items-start gap-3">
        <Avatar
          name={submission.author.displayName}
          src={submission.author.avatarUrl}
          size="sm"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-white/85">
              {submission.author.displayName}
            </span>
            <span className="text-[10px] text-white/35">
              @{submission.author.username}
            </span>
            {submission.source === "CLONE" && (
              <span className="rounded-full border border-[#4f9fff]/20 bg-[#4f9fff]/10 px-2 py-0.5 text-[9px] font-bold text-[#83bdff]">
                AI Clone
              </span>
            )}
            <span className="ml-auto text-[10px] text-white/30">
              {formatRelativeTime(submission.updatedAt)}
            </span>
          </div>
          <p
            className={cn(
              "mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-white/70",
              isLong && !expanded && "line-clamp-5",
            )}
          >
            {submission.content}
          </p>
          {isLong && (
            <button
              type="button"
              onClick={onToggleExpand}
              className="mt-1 text-[11px] font-semibold text-[#c4b5fd] hover:text-white"
            >
              {expanded ? "Read less" : "Read more"}
            </button>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onHelpful}
              disabled={isOwn || expired || pending}
              aria-pressed={submission.hasMarkedHelpful}
              className={cn(
                "rounded-lg border px-2.5 py-1.5 text-[10px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-40",
                submission.hasMarkedHelpful
                  ? "border-[#a78bfa]/30 bg-[#a78bfa]/10 text-[#d0c4ff]"
                  : "border-white/[0.09] text-white/50 hover:bg-white/[0.05] hover:text-white/80",
              )}
            >
              {submission.hasMarkedHelpful ? "Helpful ✓" : "Mark helpful"}{" "}
              {submission.helpfulCount}
            </button>
            {REACTION_CHOICES.map((reaction) => {
              const existing = submission.reactions.find(
                (item) => item.type === reaction,
              );
              return (
                <button
                  key={reaction}
                  type="button"
                  onClick={() => onReaction(reaction)}
                  disabled={pending || expired}
                  aria-label={`React ${reaction}`}
                  aria-pressed={existing?.hasReacted ?? false}
                  className={cn(
                    "rounded-lg px-2 py-1.5 text-[10px] transition disabled:opacity-40",
                    existing?.hasReacted
                      ? "bg-[#a78bfa]/15 text-white"
                      : "bg-white/[0.035] text-white/45 hover:bg-white/[0.08]",
                  )}
                >
                  {reaction} {existing?.count ?? 0}
                </button>
              );
            })}
            <span className="ml-auto text-[10px] font-semibold text-[#fbbf24]/80">
              +{submission.xpEarned} XP
            </span>
          </div>
          {totalReactions === 0 && !submission.helpfulCount && isOwn && (
            <p className="mt-2 text-[10px] text-white/30">
              Other members can mark your answer helpful or react to it.
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
