
"use client";

import { cn, formatRelativeTime } from "@/lib/utils";
import { Avatar } from "@/components/common/Avatar";
import type { DirectMessage } from "@/services/api/message.api";

interface ChatMessageProps {
  message: DirectMessage;
  isMine: boolean;
  showAvatar?: boolean;
  showTimestamp?: boolean;
}

export function ChatMessage({
  message,
  isMine,
  showAvatar = true,
  showTimestamp = false,
}: ChatMessageProps) {
  return (
    <div
      className={cn(
        "group flex gap-2.5",
        isMine ? "flex-row-reverse" : "flex-row"
      )}
    >
      {showAvatar && !isMine ? (
        <div className="flex h-7 w-7 shrink-0 items-center justify-center mt-auto mb-0.5">
          <Avatar
            name={message.senderName}
            src={message.senderAvatar}
            size="xs"
          />
        </div>
      ) : (
        <div className="w-7 shrink-0" />
      )}

      <div
        className={cn(
          "min-w-0 max-w-[85%] break-words [overflow-wrap:anywhere] flex flex-col sm:max-w-[72%]",
          isMine ? "items-end" : "items-start"
        )}
      >
        {showAvatar && !isMine && (
          <span className="text-[11px] text-white/35 mb-1 px-1">
            {message.senderName}
          </span>
        )}

        <div
          className={cn(
            "px-4 py-2.5 rounded-2xl text-[13px] leading-relaxed",
            isMine
              ? "bg-gradient-to-br from-[#4f9fff] to-[#7c6dfa] text-white rounded-br-sm shadow-[0_4px_16px_rgba(79,159,255,0.2)]"
              : "bg-white/[0.06] border border-white/[0.08] text-white/80 rounded-bl-sm"
          )}
        >
          {message.content}

          {message.isEdited && (
            <span className="ml-2 text-[10px] opacity-50">
              (edited)
            </span>
          )}
        </div>

        <div
          className={cn(
            "flex items-center gap-1.5 mt-0.5 px-1",
            isMine ? "flex-row-reverse" : "flex-row"
          )}
        >
          {showTimestamp && (
            <span className="text-[10px] text-white/25">
              {formatRelativeTime(message.createdAt)}
            </span>
          )}

          {isMine && (
            <span
              className={cn(
                "text-[10px]",
                message.isRead ? "text-[#4f9fff]" : "text-white/25"
              )}
            >
              {message.isRead ? "✓✓" : "✓"}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
