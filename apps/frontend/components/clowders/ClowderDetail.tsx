"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/common/Avatar";
import { DailyChallengePanel } from "@/components/clowders/DailyChallengePanel";
import { cn, formatNumber, formatRelativeTime } from "@/lib/utils";
import {
  getClowder,
  getClowderMembers,
  joinClowder,
  leaveClowder,
  removeClowderMember,
  updateClowder,
  updateClowderMemberRole,
} from "@/services/api/clowder.api";
import type {
  Clowder,
  ClowderMember,
  ClowderMemberRole,
} from "@/types";

type ClowderTab = "overview" | "challenges" | "members";

const TABS: Array<{ id: ClowderTab; label: string; icon: string }> = [
  { id: "overview", label: "Overview", icon: "⌂" },
  { id: "challenges", label: "Challenges", icon: "🏆" },
  { id: "members", label: "Members", icon: "👥" },
];

export function ClowderDetail({
  slug,
  initialTab,
}: {
  slug: string;
  initialTab: ClowderTab;
}) {
  const router = useRouter();
  const [clowder, setClowder] = useState<Clowder | null>(null);
  const [members, setMembers] = useState<ClowderMember[]>([]);
  const [tab, setTab] = useState(initialTab);
  const [loading, setLoading] = useState(true);
  const [membersLoading, setMembersLoading] = useState(
    initialTab === "members",
  );
  const [joining, setJoining] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [savingClowder, setSavingClowder] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editAvatarUrl, setEditAvatarUrl] = useState("");
  const [memberActionId, setMemberActionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    getClowder(slug)
      .then((result) => {
        if (active) {
          setClowder(result);
          setEditName(result.name);
          setEditDescription(result.description ?? "");
          setEditAvatarUrl(result.avatarUrl ?? "");
          setError(null);
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load this Clowder.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    const handlePopState = () => {
      const requestedTab = new URLSearchParams(window.location.search).get(
        "tab",
      );
      if (
        requestedTab === "overview" ||
        requestedTab === "challenges" ||
        requestedTab === "members"
      ) {
        setTab(requestedTab);
        if (requestedTab === "members") setMembersLoading(true);
      } else {
        setTab("challenges");
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (tab !== "members") return;

    let active = true;
    getClowderMembers(slug)
      .then((result) => {
        if (active) setMembers(result);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load Clowder members.",
          );
        }
      })
      .finally(() => {
        if (active) setMembersLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, tab]);

  function selectTab(nextTab: ClowderTab) {
    setTab(nextTab);
    if (nextTab === "members") setMembersLoading(true);
    router.replace(
      `/clowders/${encodeURIComponent(slug)}?tab=${nextTab}`,
      { scroll: false },
    );
  }

  async function handleJoin() {
    if (!clowder || joining) return;

    setJoining(true);
    setError(null);
    setNotice(null);
    try {
      const updatedClowder = await joinClowder(clowder.id);
      setClowder(updatedClowder);
      setNotice(`You joined ${updatedClowder.name}.`);
      if (tab === "members") {
        try {
          setMembers(await getClowderMembers(slug));
        } catch (membersError) {
          setError(
            membersError instanceof Error
              ? `Joined successfully, but the member list could not refresh: ${membersError.message}`
              : "Joined successfully, but the member list could not refresh.",
          );
        }
      }
    } catch (joinError) {
      setError(
        joinError instanceof Error
          ? joinError.message
          : "Could not join this Clowder.",
      );
    } finally {
      setJoining(false);
    }
  }

  async function handleLeave() {
    if (!clowder || leaving) return;

    setLeaving(true);
    setError(null);
    setNotice(null);
    try {
      const updatedClowder = await leaveClowder(clowder.id);
      setClowder(updatedClowder);
      setNotice(`You left ${updatedClowder.name}.`);
      if (tab === "members") {
        try {
          setMembers(await getClowderMembers(slug));
        } catch (membersError) {
          setError(
            membersError instanceof Error
              ? `Left successfully, but the member list could not refresh: ${membersError.message}`
              : "Left successfully, but the member list could not refresh.",
          );
        }
      }
    } catch (leaveError) {
      setError(
        leaveError instanceof Error
          ? leaveError.message
          : "Could not leave this Clowder.",
      );
    } finally {
      setLeaving(false);
    }
  }

  async function handleSaveClowder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!clowder || savingClowder) return;

    setSavingClowder(true);
    setError(null);
    setNotice(null);
    try {
      const updatedClowder = await updateClowder(clowder.slug, {
        name: editName,
        description: editDescription,
        avatarUrl: editAvatarUrl,
      });
      setClowder(updatedClowder);
      setEditName(updatedClowder.name);
      setEditDescription(updatedClowder.description ?? "");
      setEditAvatarUrl(updatedClowder.avatarUrl ?? "");
      setEditOpen(false);
      setNotice("Clowder details saved.");
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Could not update this Clowder.",
      );
    } finally {
      setSavingClowder(false);
    }
  }

  async function handleMemberRoleChange(
    memberUserId: string,
    role: ClowderMemberRole,
  ) {
    if (!clowder || memberActionId) return;

    setMemberActionId(memberUserId);
    setError(null);
    setNotice(null);
    try {
      const result = await updateClowderMemberRole(
        clowder.slug,
        memberUserId,
        role,
      );
      setClowder(result.clowder);
      setMembers(result.members);
      setNotice("Member role updated.");
    } catch (roleError) {
      setError(
        roleError instanceof Error
          ? roleError.message
          : "Could not update this member's role.",
      );
    } finally {
      setMemberActionId(null);
    }
  }

  async function handleRemoveMember(member: ClowderMember) {
    if (!clowder || memberActionId || member.isCreator) return;
    if (!window.confirm(`Remove @${member.username} from ${clowder.name}?`)) {
      return;
    }

    setMemberActionId(member.id);
    setError(null);
    setNotice(null);
    try {
      const result = await removeClowderMember(clowder.slug, member.id);
      setClowder(result.clowder);
      setMembers(result.members);
      setNotice(`@${member.username} was removed from the Clowder.`);
    } catch (removeError) {
      setError(
        removeError instanceof Error
          ? removeError.message
          : "Could not remove this member.",
      );
    } finally {
      setMemberActionId(null);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6">
        <div className="h-52 animate-pulse rounded-3xl border border-white/[0.08] bg-white/[0.03]" />
        <div className="mt-5 h-12 animate-pulse rounded-xl bg-white/[0.03]" />
      </div>
    );
  }

  if (!clowder) {
    return (
      <div className="mx-auto max-w-[800px] px-4 py-20 text-center sm:px-6">
        <div className="text-4xl">🐾</div>
        <h1 className="mt-3 text-xl font-bold text-white">Clowder not found</h1>
        <p className="mt-2 text-sm text-white/50">
          {error || "This Clowder may have been removed or the link is invalid."}
        </p>
        <button
          type="button"
          onClick={() => router.push("/clowders")}
          className="mt-5 rounded-xl border border-white/[0.1] px-4 py-2 text-sm text-white/70 transition hover:bg-white/[0.05]"
        >
          Back to Clowders
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-5 sm:px-6 sm:py-7">
      <nav
        aria-label="Breadcrumb"
        className="mb-4 flex flex-wrap items-center gap-2 text-xs text-white/35"
      >
        <button
          type="button"
          onClick={() => router.push("/clowders")}
          className="transition hover:text-white/70"
        >
          Clowders
        </button>
        <span>/</span>
        <span className="text-white/60">{clowder.name}</span>
        <span>/</span>
        <span className="text-[#c4b5fd]">
          {tab === "challenges"
            ? "Challenges"
            : tab === "members"
              ? "Members"
              : "Overview"}
        </span>
      </nav>

      <header className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-[#4f9fff]/10 via-[#a78bfa]/[0.07] to-white/[0.02] p-5 sm:p-7">
        <div className="pointer-events-none absolute -right-4 -top-10 text-[140px] opacity-[0.06]">
          🐾
        </div>
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/[0.12] bg-gradient-to-br from-[#a78bfa]/20 to-[#22d3ee]/15 text-3xl">
            {clowder.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={clowder.avatarUrl}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              "🐾"
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#c4b5fd]">
              Clowder community
            </p>
            <h1 className="mt-1 truncate text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {clowder.name}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/55">
              {clowder.description || "A place for your Clowder to connect, share, and grow."}
            </p>
            <p className="mt-3 text-xs text-white/40">
              {formatNumber(clowder.membersCount)} members
              <span className="mx-2 text-white/20">·</span>
              One new challenge every day
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {clowder.isMember && (
              <span
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-bold",
                  clowder.role === "ADMIN"
                    ? "border-[#fbbf24]/25 bg-[#fbbf24]/10 text-[#fbbf24]"
                    : clowder.role === "MODERATOR"
                      ? "border-[#4f9fff]/25 bg-[#4f9fff]/10 text-[#83bdff]"
                      : "border-white/[0.12] bg-white/[0.04] text-white/65",
                )}
              >
                {clowder.role === "ADMIN"
                  ? clowder.isCreator
                    ? "Admin · Creator"
                    : "Admin"
                  : clowder.role === "MODERATOR"
                    ? "Moderator"
                    : "Joined"}
              </span>
            )}
            {clowder.role === "ADMIN" && (
              <button
                type="button"
                onClick={() => setEditOpen((open) => !open)}
                className="rounded-xl border border-[#a78bfa]/25 bg-[#a78bfa]/10 px-3 py-2 text-xs font-semibold text-[#d0c4ff] transition hover:bg-[#a78bfa]/20"
              >
                {editOpen ? "Close editor" : "Edit Clowder"}
              </button>
            )}
            {clowder.isMember && !clowder.isCreator && (
              <button
                type="button"
                onClick={() => void handleLeave()}
                disabled={leaving}
                className="rounded-xl border border-white/[0.12] px-3 py-2 text-xs font-semibold text-white/55 transition hover:border-red-400/30 hover:text-red-300 disabled:cursor-wait disabled:opacity-50"
              >
                {leaving ? "Leaving…" : "Leave"}
              </button>
            )}
            {!clowder.isMember && (
              <button
                type="button"
                onClick={() => void handleJoin()}
                disabled={joining}
                className="shrink-0 rounded-xl bg-gradient-to-r from-[#8b72e8] to-[#5c8fe8] px-5 py-2.5 text-sm font-bold text-white shadow-[0_8px_24px_rgba(124,109,250,0.2)] transition hover:brightness-110 disabled:cursor-wait disabled:opacity-50"
              >
                {joining ? "Joining…" : "Join Clowder"}
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="mt-5 flex gap-1 overflow-x-auto rounded-xl border border-white/[0.07] bg-white/[0.025] p-1">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => selectTab(item.id)}
            aria-current={tab === item.id ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition",
              tab === item.id
                ? "bg-[#a78bfa]/15 text-[#d0c4ff]"
                : "text-white/45 hover:bg-white/[0.04] hover:text-white/80",
            )}
          >
            <span aria-hidden="true">{item.icon}</span>
            {item.label}
          </button>
        ))}
      </div>

      {error && clowder && (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-red-400/20 bg-red-400/[0.05] px-4 py-3 text-xs text-red-300"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="mt-4 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.05] px-4 py-3 text-xs text-emerald-200"
        >
          {notice}
        </p>
      )}

      {editOpen && clowder.role === "ADMIN" && (
        <form
          onSubmit={handleSaveClowder}
          className="mt-5 grid gap-3 rounded-2xl border border-[#a78bfa]/20 bg-white/[0.03] p-4 sm:grid-cols-2 sm:p-5"
        >
          <label className="text-xs font-medium text-white/60">
            Clowder name
            <input
              value={editName}
              onChange={(event) => setEditName(event.target.value)}
              maxLength={60}
              required
              className="mt-1.5 w-full rounded-lg border border-white/[0.1] bg-black/15 px-3 py-2 text-sm text-white outline-none focus:border-[#a78bfa]/40"
            />
          </label>
          <label className="text-xs font-medium text-white/60">
            Cover image URL
            <input
              value={editAvatarUrl}
              onChange={(event) => setEditAvatarUrl(event.target.value)}
              maxLength={2000}
              className="mt-1.5 w-full rounded-lg border border-white/[0.1] bg-black/15 px-3 py-2 text-sm text-white outline-none focus:border-[#a78bfa]/40"
            />
          </label>
          <label className="text-xs font-medium text-white/60 sm:col-span-2">
            Description
            <textarea
              value={editDescription}
              onChange={(event) => setEditDescription(event.target.value)}
              maxLength={500}
              rows={3}
              className="mt-1.5 w-full resize-y rounded-lg border border-white/[0.1] bg-black/15 px-3 py-2 text-sm text-white outline-none focus:border-[#a78bfa]/40"
            />
          </label>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button
              type="button"
              onClick={() => {
                setEditName(clowder.name);
                setEditDescription(clowder.description ?? "");
                setEditAvatarUrl(clowder.avatarUrl ?? "");
                setEditOpen(false);
              }}
              className="rounded-lg px-3 py-2 text-xs text-white/55 hover:bg-white/[0.05]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingClowder || !editName.trim()}
              className="rounded-lg bg-[#a78bfa]/20 px-4 py-2 text-xs font-bold text-[#d0c4ff] transition hover:bg-[#a78bfa]/30 disabled:cursor-wait disabled:opacity-50"
            >
              {savingClowder ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      )}

      <main className="mt-5">
        {tab === "challenges" &&
          (clowder.isMember ? (
            <div>
              <div className="mb-5">
                <p className="text-xs text-white/40">
                  Clowders / {clowder.name} / Challenges
                </p>
                <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="text-2xl font-bold tracking-tight text-white">
                      Daily Challenge
                    </h2>
                    <p className="mt-1 text-sm text-white/45">
                      A new mission every day. Participate, help others, and earn rewards.
                    </p>
                  </div>
                  <p className="text-xs text-white/40">
                    Today · {new Date().toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </p>
                </div>
              </div>
              <DailyChallengePanel
                slug={slug}
                isAdmin={clowder.role === "ADMIN"}
              />
            </div>
          ) : (
            <JoinPrompt clowderName={clowder.name} onJoin={handleJoin} joining={joining} />
          ))}

        {tab === "overview" && (
          <section className="grid gap-4 md:grid-cols-[minmax(0,1.4fr)_minmax(260px,1fr)]">
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5 sm:p-6">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#c4b5fd]">
                About this Clowder
              </p>
              <h2 className="mt-2 text-xl font-bold text-white">
                Welcome to {clowder.name}
              </h2>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-white/55">
                {clowder.description || "This Clowder is ready to make new memories together."}
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <OverviewStat label="Members" value={clowder.membersCount} />
                <OverviewStat label="Daily missions" value="Every day" />
              </div>
            </div>
            <div className="rounded-2xl border border-[#a78bfa]/15 bg-gradient-to-br from-[#a78bfa]/10 to-[#4f9fff]/[0.04] p-5 sm:p-6">
              <span className="text-2xl">🏆</span>
              <h3 className="mt-3 text-lg font-bold text-white">
                Today&apos;s challenge
              </h3>
              <p className="mt-2 text-sm leading-6 text-white/50">
                Take on a fresh daily mission, share your answer, and earn XP with your Clowder.
              </p>
              {clowder.isMember ? (
                <button
                  type="button"
                  onClick={() => selectTab("challenges")}
                  className="mt-4 rounded-lg bg-[#a78bfa]/15 px-3 py-2 text-xs font-semibold text-[#d0c4ff] transition hover:bg-[#a78bfa]/25"
                >
                  Open Challenges
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleJoin()}
                  disabled={joining}
                  className="mt-4 rounded-lg bg-[#a78bfa]/15 px-3 py-2 text-xs font-semibold text-[#d0c4ff] transition hover:bg-[#a78bfa]/25 disabled:opacity-50"
                >
                  {joining ? "Joining…" : "Join to participate"}
                </button>
              )}
            </div>
          </section>
        )}

        {tab === "members" && (
          <section>
            <div className="mb-4">
              <h2 className="text-xl font-bold text-white">Members</h2>
              <p className="mt-1 text-xs text-white/45">
                {formatNumber(clowder.membersCount)} people in this Clowder
              </p>
            </div>
            {membersLoading ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2].map((item) => (
                  <div
                    key={item}
                    className="h-20 animate-pulse rounded-2xl bg-white/[0.03]"
                  />
                ))}
              </div>
            ) : members.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {members.map((member) => (
                  <article
                    key={member.id}
                    className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4"
                  >
                    <Link
                      href={`/profile/${encodeURIComponent(member.username)}`}
                      className="flex min-w-0 flex-1 items-center gap-3"
                      aria-label={`View ${member.username}'s profile`}
                    >
                      <Avatar
                        name={member.displayName}
                        src={member.avatarUrl}
                        size="md"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-white/85">
                          {member.displayName}
                          {member.isCreator && (
                            <span className="ml-2 rounded-full bg-[#fbbf24]/10 px-2 py-0.5 text-[9px] font-bold text-[#fbbf24]">
                              Creator
                            </span>
                          )}
                        </span>
                        <span className="block truncate text-xs text-white/40">
                          @{member.username}
                        </span>
                        <span className="mt-1 block text-[10px] text-white/30">
                          Joined {formatRelativeTime(member.joinedAt)}
                        </span>
                      </span>
                    </Link>
                    <span
                      className={cn(
                        "rounded-full border px-2 py-1 text-[9px] font-bold",
                        member.role === "ADMIN"
                          ? "border-[#fbbf24]/20 bg-[#fbbf24]/[0.06] text-[#fbbf24]"
                          : member.role === "MODERATOR"
                            ? "border-[#4f9fff]/20 bg-[#4f9fff]/[0.06] text-[#83bdff]"
                            : "border-white/[0.1] text-white/45",
                      )}
                    >
                      {member.role}
                    </span>
                    {clowder.role === "ADMIN" && (
                      <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
                        <select
                          aria-label={`Role for ${member.displayName}`}
                          value={member.role}
                          onChange={(event) =>
                            void handleMemberRoleChange(
                              member.id,
                              event.target.value as ClowderMemberRole,
                            )
                          }
                          disabled={
                            memberActionId !== null ||
                            member.isCreator ||
                            (member.role === "ADMIN" && !clowder.isCreator)
                          }
                          className="rounded-lg border border-white/[0.1] bg-[#10101a] px-2 py-1.5 text-[10px] text-white/70 disabled:opacity-40"
                        >
                          <option value="MEMBER">Member</option>
                          <option value="MODERATOR">Moderator</option>
                          <option value="ADMIN">Admin</option>
                        </select>
                        {!member.isCreator && (
                          <button
                            type="button"
                            onClick={() => void handleRemoveMember(member)}
                            disabled={
                              memberActionId !== null ||
                              (member.role === "ADMIN" && !clowder.isCreator)
                            }
                            className="rounded-lg border border-red-400/20 px-2 py-1.5 text-[10px] font-semibold text-red-300 transition hover:bg-red-400/[0.08] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {memberActionId === member.id
                              ? "Working…"
                              : "Remove"}
                          </button>
                        )}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <p className="rounded-2xl border border-dashed border-white/[0.12] p-8 text-center text-sm text-white/40">
                No members found.
              </p>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

function JoinPrompt({
  clowderName,
  onJoin,
  joining,
}: {
  clowderName: string;
  onJoin: () => void;
  joining: boolean;
}) {
  return (
    <section className="mx-auto max-w-xl rounded-3xl border border-white/[0.08] bg-white/[0.03] p-8 text-center sm:p-10">
      <div className="text-4xl">🐾</div>
      <h2 className="mt-4 text-xl font-bold text-white">
        Join {clowderName} to take part
      </h2>
      <p className="mt-2 text-sm leading-6 text-white/50">
        Daily challenges, community answers, and this Clowder&apos;s leaderboard are available to members.
      </p>
      <button
        type="button"
        onClick={onJoin}
        disabled={joining}
        className="mt-5 rounded-xl bg-gradient-to-r from-[#8b72e8] to-[#5c8fe8] px-5 py-2.5 text-sm font-bold text-white transition hover:brightness-110 disabled:cursor-wait disabled:opacity-50"
      >
        {joining ? "Joining…" : `Join ${clowderName}`}
      </button>
    </section>
  );
}

function OverviewStat({
  label,
  value,
}: {
  label: string;
  value: number | string;
}) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-black/10 px-4 py-3">
      <p className="text-[10px] text-white/40">{label}</p>
      <p className="mt-1 text-sm font-bold text-white/80">{value}</p>
    </div>
  );
}
