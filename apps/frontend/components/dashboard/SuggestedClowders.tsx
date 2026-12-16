
"use client";

import { useState } from "react";
import Link from "next/link";
import { formatNumber } from "@/lib/utils";
import { useSuggestions } from "@/hooks/useDashboard";
import { joinClowder, leaveClowder } from "@/services/api/clowder.api";
import type { Clowder } from "@/types";

export function SuggestedClowders() {
  const { suggestedClowders } = useSuggestions();

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4">
      <div className="flex items-center justify-between mb-4">
        <p className="text-[11px] font-semibold tracking-widest uppercase text-white/30">
          Suggested Clowders
        </p>
        <Link
          href="/clowders"
          className="text-[11px] text-[#4f9fff] hover:text-[#7cb4ff] transition-colors"
        >
          See all
        </Link>
      </div>

      <div className="space-y-3">
        {suggestedClowders.map((clowder) => (
          <ClowderRow key={clowder.id} clowder={clowder} />
        ))}

        {suggestedClowders.length === 0 && (
          <p className="text-xs text-white/40 py-3">
            No suggested clowders available.
          </p>
        )}
      </div>
    </div>
  );
}

function ClowderRow({ clowder }: { clowder: Clowder }) {
  const [membership, setMembership] = useState(clowder);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleToggleJoin() {
    if (loading) return;

    setLoading(true);
    setError("");

    try {
      if (membership.isMember) {
        setMembership(await leaveClowder(clowder.id));
      } else {
        setMembership(await joinClowder(clowder.id));
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update membership."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="group flex items-start gap-3 p-2.5 rounded-xl hover:bg-white/[0.03] transition-colors -mx-1">
      <Link
        href={`/clowders/${encodeURIComponent(clowder.slug)}`}
        aria-label={`Open ${clowder.name}`}
        className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/[0.08] bg-gradient-to-br from-[#a78bfa]/20 to-[#22d3ee]/20 text-base"
      >
        {clowder.avatarUrl ? (
          <img
            src={clowder.avatarUrl}
            alt=""
            className="h-full w-full object-cover"
          />
        ) : (
          "🐾"
        )}
      </Link>

      <div className="flex-1 min-w-0">
        <Link
          href={`/clowders/${encodeURIComponent(clowder.slug)}`}
          className="mb-1 block truncate text-[13px] font-medium text-white transition hover:text-[#c4b5fd]"
        >
          {membership.name}
        </Link>

        <span className="text-[11px] text-white/35">
          {formatNumber(membership.membersCount)} members
        </span>

        <p className="text-[11px] text-white/30 mt-1 line-clamp-1">
          {membership.description || "No description provided."}
        </p>

        {error && (
          <p className="text-[10px] text-red-400 mt-1">{error}</p>
        )}
      </div>

      <button
        onClick={handleToggleJoin}
        disabled={loading}
        className={
          membership.isMember
            ? "shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-medium border border-white/[0.1] text-white/40 hover:border-red-400/30 hover:text-red-400 transition-all disabled:opacity-50"
            : "shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[#a78bfa]/10 border border-[#a78bfa]/20 text-[#a78bfa] hover:bg-[#a78bfa]/20 transition-all disabled:opacity-50"
        }
      >
        {loading
          ? "..."
          : membership.isMember
            ? membership.role === "ADMIN"
              ? "Admin"
              : membership.role === "MODERATOR"
                ? "Moderator"
                : "Joined"
            : "Join"}
      </button>
    </div>
  );
}
