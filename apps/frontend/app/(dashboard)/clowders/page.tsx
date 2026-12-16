
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Icons } from "@/components/common/Icons";
import { cn, formatNumber } from "@/lib/utils";
import {
  getMyClowders,
  getSuggestedClowders,
  searchClowders,
  joinClowder,
  leaveClowder,
  createClowder,
} from "@/services/api/clowder.api";
import type { Clowder } from "@/types";

export default function ClowdersPage() {
  const [tab, setTab] = useState<"joined" | "discover">("joined");
  const [search, setSearch] = useState("");
  const [joined, setJoined] = useState<Clowder[]>([]);
  const [discover, setDiscover] = useState<Clowder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [creating, setCreating] = useState(false);

  const loadClowders = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [myClowders, suggestedClowders] = await Promise.all([
        getMyClowders(),
        getSuggestedClowders(),
      ]);

      setJoined(myClowders);
      setDiscover(suggestedClowders);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load clowders."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClowders();
  }, [loadClowders]);

  useEffect(() => {
    const query = search.trim();

    if (!query) {
      return;
    }

    let active = true;

    const timer = setTimeout(async () => {
      try {
        const result = await searchClowders(query);

        if (!active) return;

        const results = result.data ?? [];

        if (tab === "joined") {
          setJoined(results.filter((clowder) => clowder.isMember));
        } else {
          setDiscover(results.filter((clowder) => !clowder.isMember));
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Search failed."
          );
        }
      }
    }, 350);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, tab]);

  async function handleJoin(clowder: Clowder) {
    if (updatingId) return;

    setUpdatingId(clowder.id);
    setError("");

    try {
      const updatedClowder = await joinClowder(clowder.id);
      setJoined((current) => [
        updatedClowder,
        ...current.filter((item) => item.id !== updatedClowder.id),
      ]);
      setDiscover((current) =>
        current.filter((item) => item.id !== updatedClowder.id),
      );
      await loadClowders();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not join this clowder."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleLeave(clowder: Clowder) {
    if (updatingId) return;

    setUpdatingId(clowder.id);
    setError("");

    try {
      const updatedClowder = await leaveClowder(clowder.id);
      setJoined((current) =>
        current.filter((item) => item.id !== updatedClowder.id),
      );
      setDiscover((current) => [
        updatedClowder,
        ...current.filter((item) => item.id !== updatedClowder.id),
      ]);
      await loadClowders();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not leave this clowder."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!newName.trim() || creating) return;

    setCreating(true);
    setError("");

    try {
      const createdClowder = await createClowder({
        name: newName.trim(),
        description: newDescription.trim() || undefined,
      });

      setJoined((current) => [
        createdClowder,
        ...current.filter((item) => item.id !== createdClowder.id),
      ]);
      setDiscover((current) =>
        current.filter((item) => item.id !== createdClowder.id),
      );
      setNewName("");
      setNewDescription("");
      setShowCreate(false);
      await loadClowders();
      setTab("joined");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create clowder."
      );
    } finally {
      setCreating(false);
    }
  }

  const visibleClowders = (tab === "joined" ? joined : discover).filter(
    (clowder) => {
      if (search.trim()) {
        return clowder.name.toLowerCase().includes(search.trim().toLowerCase());
      }

      return true;
    }
  );

  return (
    <div className="mx-auto w-full max-w-[960px] px-3 py-4 sm:px-6 sm:py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Clowders
          </h1>
          <p className="text-[13px] text-white/40 mt-0.5">
            {joined.length} joined · {discover.length} to discover
          </p>
        </div>

        <button
          onClick={() => setShowCreate((value) => !value)}
          className="flex items-center gap-2 px-4 py-2 rounded-[10px] bg-gradient-to-br from-[#4f9fff] to-[#7c6dfa] text-[13px] font-semibold text-white shadow-[0_0_20px_rgba(79,159,255,0.3)] hover:-translate-y-0.5 transition-all"
        >
          <Icons.Plus size={16} />
          Create Clowder
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="mb-5 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 space-y-3"
        >
          <h2 className="text-sm font-semibold text-white">
            Create a Clowder
          </h2>

          <input
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            placeholder="Clowder name"
            maxLength={60}
            required
            className="w-full rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-2 text-sm text-white outline-none"
          />

          <textarea
            value={newDescription}
            onChange={(event) => setNewDescription(event.target.value)}
            placeholder="Description (optional)"
            maxLength={500}
            rows={3}
            className="w-full rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-2 text-sm text-white outline-none resize-none"
          />

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={creating || !newName.trim()}
              className="px-4 py-2 rounded-lg bg-[#4f9fff] text-sm font-semibold text-white disabled:opacity-50"
            >
              {creating ? "Creating..." : "Create"}
            </button>

            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-lg border border-white/[0.1] text-sm text-white/60"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="flex items-center gap-1 bg-white/[0.03] border border-white/[0.07] rounded-xl p-1 w-fit mb-5">
        {(["joined", "discover"] as const).map((value) => (
          <button
            key={value}
            onClick={() => setTab(value)}
            className={cn(
              "px-4 py-1.5 rounded-[8px] text-[13px] font-medium capitalize transition-all",
              tab === value
                ? "bg-[#4f9fff]/15 text-[#4f9fff]"
                : "text-white/40 hover:text-white/70"
            )}
          >
            {value === "joined"
              ? `Joined (${joined.length})`
              : "Discover"}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2 px-3 py-2 rounded-[9px] border border-white/[0.08] bg-white/[0.03] mb-5">
        <Icons.Search size={14} className="text-white/30 shrink-0" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search clowders..."
          className="flex-1 bg-transparent text-[13px] text-white placeholder:text-white/25 outline-none"
        />
      </div>

      {error && (
        <p className="text-sm text-red-400 mb-4">{error}</p>
      )}

      {loading ? (
        <p className="text-center py-20 text-sm text-white/40">
          Loading clowders...
        </p>
      ) : visibleClowders.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-4xl mb-3">🐾</p>
          <p className="text-white/40">No clowders found</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleClowders.map((clowder) => (
            <ClowderCard
              key={clowder.id}
              clowder={clowder}
              updating={updatingId === clowder.id}
              onJoin={() => handleJoin(clowder)}
              onLeave={() => handleLeave(clowder)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ClowderCard({
  clowder,
  updating,
  onJoin,
  onLeave,
}: {
  clowder: Clowder;
  updating: boolean;
  onJoin: () => void;
  onLeave: () => void;
}) {
  return (
    <article className="group overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.03] transition-all hover:border-white/[0.14] hover:bg-white/[0.05]">
      <Link
        href={`/clowders/${encodeURIComponent(clowder.slug)}`}
        aria-label={`Open ${clowder.name}`}
        className="block"
      >
        <div className="h-16 bg-gradient-to-r from-[#4f9fff]/15 via-[#a78bfa]/15 to-[#22d3ee]/15" />

        <div className="relative -mt-6 p-4 pb-2">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#a78bfa]/20 to-[#22d3ee]/20 border-2 border-[#080811] flex items-center justify-center overflow-hidden">
            {clowder.avatarUrl ? (
              <img
                src={clowder.avatarUrl}
                alt=""
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-xl">🐾</span>
            )}
          </div>

          <h3 className="mt-3 text-[14px] font-bold text-white transition group-hover:text-[#c4b5fd]">
            {clowder.name}
          </h3>

          <p className="mt-1 mb-3 line-clamp-2 text-[12px] leading-relaxed text-white/50">
            {clowder.description || "No description provided."}
          </p>

          <span className="text-[11px] text-white/30">
            {formatNumber(clowder.membersCount)} members
          </span>
        </div>
      </Link>

      <div className="flex justify-end px-4 pb-4">
        <div className="flex items-center gap-2">
          {clowder.isMember && (
            <span
              className={cn(
                "rounded-full border px-2.5 py-1 text-[10px] font-bold",
                clowder.role === "ADMIN"
                  ? "border-[#fbbf24]/25 bg-[#fbbf24]/10 text-[#fbbf24]"
                  : clowder.role === "MODERATOR"
                    ? "border-[#4f9fff]/25 bg-[#4f9fff]/10 text-[#83bdff]"
                    : "border-white/[0.12] bg-white/[0.04] text-white/60",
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
          {clowder.isMember ? (
            !clowder.isCreator && (
              <button
                onClick={onLeave}
                disabled={updating}
                className="rounded-lg border border-white/[0.12] px-3 py-1.5 text-[12px] font-semibold text-white/50 transition-all hover:border-red-400/30 hover:text-red-400 disabled:cursor-wait disabled:opacity-50"
              >
                {updating ? "Please wait..." : "Leave"}
              </button>
            )
          ) : (
            <button
              onClick={onJoin}
              disabled={updating}
              className="rounded-lg border border-[#a78bfa]/25 bg-[#a78bfa]/10 px-3 py-1.5 text-[12px] font-semibold text-[#a78bfa] transition-all hover:bg-[#a78bfa]/20 disabled:cursor-wait disabled:opacity-50"
            >
              {updating ? "Please wait..." : "Join"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
