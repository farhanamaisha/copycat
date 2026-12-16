"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Avatar } from "@/components/common/Avatar";
import { formatNumber } from "@/lib/utils";
import {
  getFollowers,
  getFollowing,
  type SearchedUser,
} from "@/services/api/social.api";
import { getUserClowders } from "@/services/api/clowder.api";
import type { Clowder } from "@/types";

type ListKind = "followers" | "following" | "clowders";

interface ProfileSocialStatsProps {
  userId: string;
  followersCount: number;
  followingCount: number;
  clowdersCount: number;
  extraStats?: Array<{
    label: string;
    value: string | number;
    color?: string;
  }>;
}

export function ProfileSocialStats({
  userId,
  followersCount,
  followingCount,
  clowdersCount,
  extraStats = [],
}: ProfileSocialStatsProps) {
  const [selectedList, setSelectedList] = useState<ListKind | null>(null);
  const [users, setUsers] = useState<SearchedUser[]>([]);
  const [clowders, setClowders] = useState<Clowder[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState("");
  const requestId = useRef(0);

  const stats = [
    { kind: "followers" as const, label: "Followers", value: followersCount },
    { kind: "following" as const, label: "Following", value: followingCount },
    { kind: "clowders" as const, label: "Clowders", value: clowdersCount },
  ];

  async function toggleList(kind: ListKind) {
    const currentRequestId = ++requestId.current;
    if (selectedList === kind) {
      setSelectedList(null);
      return;
    }

    setSelectedList(kind);
    setUsers([]);
    setClowders([]);
    setListError("");
    setListLoading(true);

    try {
      if (kind === "followers") {
        const response = await getFollowers(userId);
        if (requestId.current === currentRequestId) setUsers(response.data);
      } else if (kind === "following") {
        const response = await getFollowing(userId);
        if (requestId.current === currentRequestId) setUsers(response.data);
      } else {
        const response = await getUserClowders(userId);
        if (requestId.current === currentRequestId) setClowders(response);
      }
    } catch (error) {
      if (requestId.current === currentRequestId) {
        setListError(
          error instanceof Error ? error.message : "Could not load this list.",
        );
      }
    } finally {
      if (requestId.current === currentRequestId) setListLoading(false);
    }
  }

  const listTitle =
    selectedList === "followers"
      ? "Followers"
      : selectedList === "following"
        ? "Following"
        : "Your Clowders";

  return (
    <>
      <div className="flex items-center gap-1 flex-wrap">
        {stats.map(({ kind, label, value }, index) => (
          <div key={kind} className="flex items-center">
            <button
              type="button"
              onClick={() => void toggleList(kind)}
              aria-expanded={selectedList === kind}
              aria-controls="profile-social-list"
              className="text-center px-3 py-1 rounded-lg hover:bg-white/[0.04] transition-colors"
            >
              <p className="text-[15px] font-bold text-white">
                {formatNumber(value)}
              </p>
              <p className="text-[11px] text-white/35">{label}</p>
            </button>
            {index < stats.length - 1 && (
              <div className="w-px h-6 bg-white/[0.08]" />
            )}
          </div>
        ))}
        {extraStats.map(({ label, value, color }, index) => (
          <div key={label} className="flex items-center">
            <div className="w-px h-6 bg-white/[0.08]" />
            <div className="text-center px-3 py-1">
              <p className={`text-[15px] font-bold ${color ?? "text-white"}`}>
                {value}
              </p>
              <p className="text-[11px] text-white/35">{label}</p>
            </div>
            {index < extraStats.length - 1 && (
              <div className="w-px h-6 bg-white/[0.08]" />
            )}
          </div>
        ))}
      </div>

      {selectedList && (
        <section
          id="profile-social-list"
          aria-live="polite"
          className="mt-4 rounded-xl border border-white/[0.08] bg-black/20 p-4"
        >
          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-white">{listTitle}</h3>
            <button
              type="button"
              onClick={() => {
                requestId.current += 1;
                setSelectedList(null);
                setListLoading(false);
              }}
              className="text-xs text-white/45 hover:text-white"
            >
              Close
            </button>
          </div>

          {listLoading ? (
            <p className="text-sm text-white/40">Loading {listTitle.toLowerCase()}...</p>
          ) : listError ? (
            <p role="alert" className="text-sm text-red-400">
              {listError}
            </p>
          ) : selectedList === "clowders" ? (
            clowders.length === 0 ? (
              <p className="text-sm text-white/40">No Clowders to show yet.</p>
            ) : (
              <div className="space-y-2">
                {clowders.map((clowder) => (
                  <Link
                    key={clowder.id}
                    href={`/clowders/${encodeURIComponent(clowder.slug)}`}
                    aria-label={`Open ${clowder.name}`}
                    className="flex items-center gap-3 rounded-lg bg-white/[0.03] p-3"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#a78bfa]/10">
                      🐾
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-white">
                        {clowder.name}
                      </p>
                      <p className="truncate text-xs text-white/40">
                        {clowder.description || "No description"}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-white/40">
                      {formatNumber(clowder.membersCount)} members
                    </span>
                  </Link>
                ))}
                <Link
                  href="/clowders"
                  className="inline-block pt-1 text-xs text-[#4f9fff] hover:text-[#7cb4ff]"
                >
                  Manage Clowders
                </Link>
              </div>
            )
          ) : users.length === 0 ? (
            <p className="text-sm text-white/40">No {listTitle.toLowerCase()} yet.</p>
          ) : (
            <div className="space-y-2">
              {users.map((person) => (
                <Link
                  key={person.id}
                  href={`/profile/${encodeURIComponent(person.username)}`}
                  className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-white/[0.05]"
                >
                  <Avatar
                    src={person.avatarUrl}
                    name={person.displayName || person.username}
                    size="sm"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-white">
                      {person.displayName || person.username}
                    </span>
                    <span className="block truncate text-xs text-white/40">
                      @{person.username}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}
    </>
  );
}
