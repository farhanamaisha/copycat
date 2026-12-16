
"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { ChatMessage } from "./ChatMessage";
import { MessageInput } from "./MessageInput";
import { cn, formatRelativeTime } from "@/lib/utils";
import { Avatar } from "@/components/common/Avatar";
import {
  getMessages,
  sendMessage,
  type DirectMessage,
} from "@/services/api/message.api";
import type { Conversation as SystemConversation } from "@/types/systems";

interface ChatPanelProps {
  conversation: SystemConversation;
  currentUserId: string;
}

export function ChatPanel({
  conversation,
  currentUserId,
}: ChatPanelProps) {
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);

  const isGroup = conversation.type === "group";
  const isCloneChannel = conversation.type === "clone_channel";
  const isDirect = conversation.type === "direct";

  const displayName =
    conversation.name ??
    conversation.participants[0]?.displayName ??
    "Unknown";

  const isOnline = conversation.participants[0]?.isOnline ?? false;

  const loadMessages = useCallback(async () => {
    if (!isDirect) {
      setMessages([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await getMessages(conversation.id);
      setMessages(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load messages."
      );
    } finally {
      setLoading(false);
    }
  }, [conversation.id, isDirect]);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function handleSend(content: string) {
    const recipientId = conversation.participants[0]?.id;

    if (!isDirect || !recipientId || sending || !content.trim()) {
      return;
    }

    setSending(true);
    setError(null);

    try {
      const newMessage = await sendMessage(
        recipientId,
        content.trim()
      );

      setMessages((previous) => [...previous, newMessage]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not send message."
      );
    } finally {
      setSending(false);
    }
  }

  const grouped = messages.reduce<
    { date: string; msgs: DirectMessage[] }[]
  >((acc, msg) => {
    const date = new Date(msg.createdAt).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });

    const last = acc[acc.length - 1];

    if (last?.date === date) {
      last.msgs.push(msg);
    } else {
      acc.push({ date, msgs: [msg] });
    }

    return acc;
  }, []);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-5 py-4 border-b border-white/[0.06] bg-[#080811]/60 backdrop-blur-xl">
        <div className="relative">
          {isCloneChannel ? (
            <Avatar
              name={displayName}
              size="sm"
              isClone
              cloneAvatarConfig={conversation.cloneAvatarConfig}
            />
          ) : !isGroup ? (
            <Avatar
              name={displayName}
              src={conversation.participants[0]?.avatarUrl}
              size="sm"
            />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-gradient-to-br from-white/10 to-white/5 text-sm font-semibold text-white/60">
              {displayName.slice(0, 2).toUpperCase()}
            </div>
          )}

          {!isGroup && !isCloneChannel && (
            <span
              className={cn(
                "absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#080811]",
                isOnline ? "bg-emerald-400" : "bg-white/20"
              )}
            />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-[14px] font-semibold text-white truncate">
            {displayName}
          </p>

          <p className="text-[11px] text-white/35">
            {isCloneChannel
              ? "Your AI Clone"
              : isGroup
                ? `${conversation.participants.length} members`
                : isOnline
                  ? "Online now"
                  : `Last seen ${formatRelativeTime(
                      conversation.participants[0]?.lastSeen ?? ""
                    )}`}
          </p>
        </div>

        <div className="flex items-center gap-1">
          <button
            disabled
            aria-label="Calls unavailable"
            className="p-2 rounded-lg text-white/30 opacity-50"
          >
            📞
          </button>
          <button
            disabled
            aria-label="Search unavailable"
            className="p-2 rounded-lg text-white/30 opacity-50"
          >
            🔍
          </button>
          <button
            disabled
            aria-label="More options unavailable"
            className="p-2 rounded-lg text-white/30 opacity-50"
          >
            ⋯
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1">
        {loading && (
          <p className="text-center py-8 text-xs text-white/40">
            Loading messages...
          </p>
        )}

        {error && (
          <div className="text-center py-4 space-y-2">
            <p className="text-xs text-red-400">{error}</p>
            <button
              onClick={() => void loadMessages()}
              className="text-xs text-[#4f9fff] hover:text-[#7cb4ff]"
            >
              Try again
            </button>
          </div>
        )}

        {!loading && !error && !isDirect && (
          <p className="text-center py-8 text-xs text-white/40">
            {isCloneChannel
              ? "AI Clone messaging is not connected to this chat panel yet."
              : "Group messaging is not supported by the current backend API."}
          </p>
        )}

        {!loading && !error && isDirect && messages.length === 0 && (
          <p className="text-center py-8 text-xs text-white/40">
            No messages yet. Start the conversation.
          </p>
        )}

        {grouped.map(({ date, msgs }) => (
          <div key={date}>
            <div className="flex items-center gap-3 my-4">
              <div className="flex-1 h-px bg-white/[0.06]" />
              <span className="text-[11px] text-white/25 font-medium">
                {date}
              </span>
              <div className="flex-1 h-px bg-white/[0.06]" />
            </div>

            <div className="space-y-1">
              {msgs.map((msg, index) => {
                const isMine = msg.senderId === currentUserId;
                const prevMsg = msgs[index - 1];

                const showAvatar =
                  !prevMsg || prevMsg.senderId !== msg.senderId;

                const showTimestamp =
                  !msgs[index + 1] ||
                  new Date(msgs[index + 1]?.createdAt ?? "").getTime() -
                    new Date(msg.createdAt).getTime() >
                    60000;

                return (
                  <ChatMessage
                    key={msg.id}
                    message={msg}
                    isMine={isMine}
                    showAvatar={showAvatar}
                    showTimestamp={showTimestamp}
                  />
                );
              })}
            </div>
          </div>
        ))}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      {isDirect ? (
        <div className={sending ? "opacity-70 pointer-events-none" : ""}>
          <MessageInput
            onSend={handleSend}
            placeholder={`Message ${displayName}...`}
          />
        </div>
      ) : (
        <div className="border-t border-white/[0.06] px-5 py-4">
          <p className="text-center text-xs text-white/35">
            Messaging is not available for this conversation type yet.
          </p>
        </div>
      )}
    </div>
  );
}
