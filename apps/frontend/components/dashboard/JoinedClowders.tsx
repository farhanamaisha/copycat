"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getMyClowders } from "@/services/api/clowder.api";
import type { Clowder } from "@/types";

export function JoinedClowders() {
  const [clowders, setClowders] = useState<Clowder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadClowders() {
      setLoading(true);
      setError("");

      try {
        const joinedClowders = await getMyClowders();
        if (active) setClowders(joinedClowders);
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load your joined Clowders.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadClowders();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-white">Clowders you joined</h2>
          <p className="mt-1 text-xs text-white/40">
            Your memberships from the Copy Cat community.
          </p>
        </div>
        <Link
          href="/clowders"
          className="shrink-0 rounded-lg border border-white/[0.1] px-3 py-2 text-xs font-medium text-[#4f9fff] transition-colors hover:bg-white/[0.05]"
        >
          Manage
        </Link>
      </div>

      {loading ? (
        <p className="py-3 text-sm text-white/40">Loading your Clowders...</p>
      ) : error ? (
        <div className="flex items-center justify-between gap-3">
          <p role="alert" className="text-sm text-red-400">
            {error}
          </p>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="shrink-0 text-xs text-white/60 hover:text-white"
          >
            Retry
          </button>
        </div>
      ) : clowders.length === 0 ? (
        <p className="py-3 text-sm text-white/40">
          You haven&apos;t joined any Clowders yet.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {clowders.map((clowder) => (
            <li
              key={clowder.id}
              className="flex min-w-0 items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] p-3"
            >
              <Link
                href={`/clowders/${encodeURIComponent(clowder.slug)}`}
                className="flex min-w-0 flex-1 items-center gap-3"
                aria-label={`Open ${clowder.name}`}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#a78bfa]/10 text-lg">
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
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-white">
                    {clowder.name}
                  </span>
                  <span className="block truncate text-xs text-white/40">
                    {clowder.membersCount} members
                    {clowder.description ? ` · ${clowder.description}` : ""}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
