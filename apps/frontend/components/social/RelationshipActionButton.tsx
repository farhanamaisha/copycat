"use client";

import { useEffect, useRef, useState } from "react";

export function RelationshipActionButton({
  statusLabel,
  actionLabel,
  disabled,
  onAction,
  className,
}: {
  statusLabel: string;
  actionLabel: string;
  disabled?: boolean;
  onAction: () => void | Promise<void>;
  className: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className={className}
      >
        {statusLabel}
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-1 min-w-32 rounded-xl border border-white/10 bg-[#10101a] p-1 shadow-xl"
        >
          <button
            type="button"
            role="menuitem"
            disabled={disabled}
            onClick={() => {
              setOpen(false);
              void onAction();
            }}
            className="w-full rounded-lg px-3 py-2 text-left text-xs font-medium text-red-400 transition-colors hover:bg-red-400/10 disabled:opacity-50"
          >
            {actionLabel}
          </button>
        </div>
      )}
    </div>
  );
}
