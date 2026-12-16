// apps/frontend/components/reactions/ReactionPicker.tsx
"use client";

import { useState, useRef, useEffect } from "react";
import { cn, formatNumber } from "@/lib/utils";
import type { ReactionSummary, ReactionType } from "@/types/systems";

const ALL_REACTIONS: ReactionType[] = [
  "❤️",
  "😂",
  "😍",
  "😢",
  "😮",
  "👍",
  "🔥",
  "🤯",
  "🐱",
];

interface ReactionPickerProps {
  reactions: ReactionSummary[];
  onReact: (type: ReactionType) => void | Promise<void>;
  size?: "sm" | "md";
}

export function ReactionPicker({
  reactions,
  onReact,
  size = "md",
}: ReactionPickerProps) {
  const [showPicker, setShowPicker] = useState(false);
  const [isReacting, setIsReacting] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setShowPicker(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setShowPicker(false);
    }

    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const totalReactions = reactions.reduce((sum, r) => sum + r.count, 0);
  const selectedReaction = reactions.find((reaction) => reaction.hasReacted);
  const popularReactions = [...reactions]
    .filter((reaction) => reaction.count > 0)
    .sort((left, right) => right.count - left.count)
    .slice(0, 3);
  const buttonSize =
    size === "sm" ? "min-h-8 px-2.5 text-xs" : "min-h-9 px-3 text-sm";

  async function selectReaction(type: ReactionType) {
    if (isReacting) return;

    setIsReacting(true);
    try {
      await onReact(type);
      setShowPicker(false);
    } finally {
      setIsReacting(false);
    }
  }

  return (
    <div
      ref={ref}
      className="relative flex min-w-0 items-center gap-2"
      onMouseEnter={() => setShowPicker(true)}
      onMouseLeave={() => setShowPicker(false)}
    >
      <button
        type="button"
        aria-label={
          selectedReaction
            ? `Change your reaction, ${totalReactions} reactions`
            : `Add a reaction${totalReactions ? `, ${totalReactions} reactions` : ""}`
        }
        aria-haspopup="true"
        aria-expanded={showPicker}
        disabled={isReacting}
        onClick={() => setShowPicker(true)}
        className={cn(
          "inline-flex shrink-0 items-center gap-1.5 rounded-full border font-medium transition-all duration-200 disabled:cursor-wait disabled:opacity-60",
          buttonSize,
          selectedReaction
            ? "border-[#4f9fff]/35 bg-[#4f9fff]/10 text-[#9bcaff] shadow-[0_0_16px_rgba(79,159,255,0.12)]"
            : showPicker
              ? "border-[#4f9fff]/30 bg-[#4f9fff]/10 text-white/80"
              : "border-white/[0.08] bg-white/[0.03] text-white/50 hover:border-white/[0.15] hover:bg-white/[0.06] hover:text-white/80",
        )}
      >
        <span className={size === "sm" ? "text-sm" : "text-base"}>
          {selectedReaction?.type ?? "＋"}
        </span>
        <span className="whitespace-nowrap">
          {totalReactions
            ? `${formatNumber(totalReactions)} reaction${totalReactions === 1 ? "" : "s"}`
            : "React"}
        </span>
      </button>

      {totalReactions > 1 && (
        <span
          aria-label={`Popular reactions: ${popularReactions
            .map((reaction) => reaction.type)
            .join(" ")}`}
          className="flex items-center -space-x-1 text-[15px]"
        >
          {popularReactions.map((reaction) => (
            <span
              key={reaction.type}
              title={`${reaction.type} ${formatNumber(reaction.count)}`}
              className="rounded-full bg-[#11111d] px-0.5"
            >
              {reaction.type}
            </span>
          ))}
        </span>
      )}

      {showPicker && (
        <div
          role="group"
          aria-label="Choose a reaction"
          className="absolute bottom-full left-0 z-50 mb-2 grid w-max grid-cols-5 gap-1 rounded-2xl border border-white/[0.12] bg-[#0d0d1a]/98 p-2 shadow-[0_8px_32px_rgba(0,0,0,0.5)] backdrop-blur-xl animate-in fade-in slide-in-from-bottom-2 duration-150"
        >
          {ALL_REACTIONS.map((type) => (
            <button
              type="button"
              key={type}
              aria-label={`React with ${type}`}
              aria-pressed={selectedReaction?.type === type}
              disabled={isReacting}
              onClick={() => void selectReaction(type)}
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-xl text-lg transition-all duration-150 hover:scale-110 disabled:cursor-wait disabled:opacity-50",
                selectedReaction?.type === type
                  ? "bg-[#4f9fff]/20 ring-1 ring-[#4f9fff]/40"
                  : "hover:bg-white/[0.08]",
              )}
            >
              {type}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ReactionBar({ reactions }: { reactions: ReactionSummary[] }) {
  const visible = reactions.filter((r) => r.count > 0);
  if (visible.length === 0) return null;

  const total = visible.reduce((s, r) => s + r.count, 0);

  return (
    <div className="flex items-center gap-2">
      <div className="flex -space-x-1">
        {visible.slice(0, 4).map((r) => (
          <span key={r.type} className="text-[13px]">{r.type}</span>
        ))}
      </div>
      <span className="text-[12px] text-white/35">{total}</span>
    </div>
  );
}