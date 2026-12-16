
"use client";

import { chatWithClone } from "@/services/api/ai.api";
import { getChatHistory } from "@/services/api/clone.api";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { CLONE_MOODS } from "@/constants";
import { useCloneWidget } from "@/hooks/useDashboard";
import { Icons } from "@/components/common/Icons";
import { Avatar } from "@/components/common/Avatar";
import { useAuth } from "@/contexts/AuthContext";

interface ChatMessageType {
  from: "clone" | "user";
  text: string;
}

export function FloatingCloneWidget() {
  const { isOpen, setIsOpen, currentThought, clone } = useCloneWidget();
  const { user } = useAuth();

  const [showThought, setShowThought] = useState(false);
  const [isPulsing, setIsPulsing] = useState(false);
  const thoughtRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<ChatMessageType[]>([]);
  const [sending, setSending] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  const moodConfig = clone
    ? CLONE_MOODS[clone.mood] ?? CLONE_MOODS.curious
    : null;

  async function handleSend() {
    if (!message.trim() || sending || !clone) return;

    const userMessage = message.trim();
    setSending(true);
    setChatError(null);

    try {
      await chatWithClone(userMessage);
      setMessages(await getChatHistory());
      setMessage("");
    } catch (error) {
      console.error("Chat failed:", error);
      setChatError(
        error instanceof Error ? error.message : "Could not send your message.",
      );
    } finally {
      setSending(false);
    }
  }

  // Thought bubble
  useEffect(() => {
    if (isOpen || !clone || !currentThought) {
      setShowThought(false);
      setIsPulsing(false);
      return;
    }

    const interval = setInterval(() => {
      setIsPulsing(true);
      setShowThought(true);

      thoughtRef.current = setTimeout(() => {
        setShowThought(false);
        setIsPulsing(false);
      }, 5000);
    }, 12000);

    return () => {
      clearInterval(interval);

      if (thoughtRef.current) {
        clearTimeout(thoughtRef.current);
      }
    };
  }, [isOpen, clone, currentThought]);

  // Load actual chat history
  useEffect(() => {
    let active = true;

    async function loadChat() {
      if (!clone) return;

      try {
        setHistoryLoading(true);

        const history = await getChatHistory();

        if (active) {
          setMessages(history);
        }
      } catch (error) {
        console.error("Failed to load chat history:", error);
      } finally {
        if (active) {
          setHistoryLoading(false);
        }
      }
    }

    if (isOpen && clone) {
      loadChat();
    }

    return () => {
      active = false;
    };
  }, [isOpen, clone]);

  useEffect(() => {
    if (!isOpen || historyLoading) return;

    const container = messagesContainerRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [historyLoading, isOpen, messages.length, sending]);

  return (
    <div className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-3 z-50 flex flex-col items-end gap-3 sm:right-6 lg:bottom-6">

      {/* Thought bubble */}
      {showThought && !isOpen && clone && currentThought && (
        <div className="animate-in slide-in-from-bottom-2 fade-in duration-300 max-w-[240px] rounded-2xl rounded-br-sm border border-white/[0.12] bg-[#0d0d1a]/95 backdrop-blur-xl p-3.5 shadow-[0_8px_32px_rgba(0,0,0,0.4)]">
          <p className="text-[12px] text-white/75 leading-relaxed">
            {currentThought}
          </p>

          <div className="flex items-center gap-1.5 mt-2">
            <span className="text-[11px]">{moodConfig?.emoji}</span>
            <span className="text-[10px] text-white/35">
              {clone.name}
            </span>
          </div>
        </div>
      )}

      {/* Chat panel */}
      {isOpen && (
        <div className="w-[calc(100vw-48px)] max-w-[300px] animate-in slide-in-from-bottom-4 fade-in duration-300 overflow-hidden rounded-2xl border border-[#4f9fff]/20 bg-[#0a0a14]/98 shadow-[0_16px_48px_rgba(0,0,0,0.6),0_0_0_1px_rgba(79,159,255,0.08)] backdrop-blur-xl">

          {/* Header */}
          <div className="flex items-center gap-3 px-4 py-3 border-b border-white/[0.07] bg-gradient-to-r from-[#4f9fff]/[0.06] to-[#a78bfa]/[0.04]">
            <Avatar
              name={clone?.name ?? "Your Clone"}
              cloneAvatarConfig={clone?.avatarConfig}
              isClone
              size="sm"
            />

            <div className="flex-1">
              <p className="text-[13px] font-semibold text-white">
                {clone?.name ?? "Your Clone"}
              </p>

              {clone && moodConfig && (
                <div className="flex items-center gap-1">
                  <span className="text-[10px]">
                    {moodConfig.emoji}
                  </span>

                  <span
                    className="text-[10px]"
                    style={{ color: moodConfig.color }}
                  >
                    {moodConfig.label}
                  </span>
                </div>
              )}
            </div>

            <button
              onClick={() => setIsOpen(false)}
              className="p-1.5 rounded-lg text-white/30 hover:text-white/70 hover:bg-white/[0.07] transition-all"
            >
              ✕
            </button>
          </div>

          {/* Messages */}
          <div
            ref={messagesContainerRef}
            aria-label="Clone chat messages"
            className="h-[min(200px,35dvh)] overflow-y-auto p-4 space-y-3 scrollbar-thin"
          >

            {!clone ? (
              <p className="text-[12px] text-white/50 text-center py-8">
                Your Clone is not available yet.
              </p>
            ) : historyLoading ? (
              <p className="text-[12px] text-white/50 text-center py-8">
                Loading conversation...
              </p>
            ) : (
              <>
                {messages.map((msg, index) => (
                  <ChatMessage
                    key={index}
                    from={msg.from}
                    name={msg.from === "clone" ? clone.name : "You"}
                    message={msg.text}
                    cloneAvatarConfig={clone.avatarConfig}
                    userAvatarUrl={user?.avatarUrl}
                  />
                ))}

                {sending && (
                  <ChatMessage
                    from="clone"
                    name={clone.name}
                    message="Thinking..."
                    cloneAvatarConfig={clone.avatarConfig}
                    userAvatarUrl={user?.avatarUrl}
                  />
                )}
              </>
            )}
          </div>

          {chatError && (
            <p role="alert" className="px-3 pb-2 text-[11px] text-red-400">
              {chatError}
            </p>
          )}

          {/* Input */}
          <div className="p-3 border-t border-white/[0.07]">
            <div className="flex items-center gap-2 rounded-[10px] border border-white/[0.1] bg-white/[0.04] px-3 py-2">

              <input
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleSend();
                  }
                }}
                type="text"
                disabled={!clone || sending}
                placeholder={
                  clone
                    ? `Talk to ${clone.name}...`
                    : "Clone unavailable"
                }
                className="flex-1 bg-transparent text-[13px] text-white placeholder:text-white/25 outline-none disabled:opacity-50"
              />

              <button
                onClick={handleSend}
                disabled={!clone || sending || !message.trim()}
                className="shrink-0 p-1 rounded-md bg-[#4f9fff]/20 text-[#4f9fff] hover:bg-[#4f9fff]/30 transition-colors disabled:opacity-40"
              >
                <Icons.ChevronRight size={14} />
              </button>
            </div>
            {clone && user && (
              <Link
                href={`/messages?cloneUserId=${encodeURIComponent(user.id)}&username=${encodeURIComponent(user.username)}`}
                className="mt-2 block text-right text-[11px] text-[#4f9fff] hover:text-[#7cb4ff]"
              >
                Open in inbox
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Trigger */}
      <button
        onClick={() => {
          setIsOpen((v: boolean) => !v);
          setShowThought(false);
          setIsPulsing(false);
        }}
        className={cn(
          "relative w-14 h-14 rounded-2xl flex items-center justify-center",
          "bg-gradient-to-br from-[#4f9fff] via-[#7c6dfa] to-[#a78bfa]",
          "shadow-[0_0_24px_rgba(79,159,255,0.4),0_8px_24px_rgba(0,0,0,0.4)]",
          "hover:shadow-[0_0_36px_rgba(79,159,255,0.6),0_8px_24px_rgba(0,0,0,0.4)]",
          "hover:scale-105 active:scale-95 transition-all duration-200",
          "border border-white/20"
        )}
      >
        {isOpen ? (
          <span className="text-2xl select-none">✕</span>
        ) : (
          <Avatar
            name={clone?.name ?? "Your Clone"}
            cloneAvatarConfig={clone?.avatarConfig}
            isClone
            size="lg"
            className="scale-90"
          />
        )}

        {!isOpen && clone && (
          <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-emerald-400 rounded-full border-2 border-[#4f9fff]" />
        )}

        {isPulsing && !isOpen && (
          <span className="absolute inset-0 rounded-2xl border-2 border-[#4f9fff]/40 animate-ping" />
        )}
      </button>
    </div>
  );
}

function ChatMessage({
  from,
  name,
  message,
  cloneAvatarConfig,
  userAvatarUrl,
}: {
  from: "clone" | "user";
  name: string;
  message: string;
  cloneAvatarConfig?: string | null;
  userAvatarUrl?: string | null;
}) {
  return (
    <div className="flex items-start gap-2">
      <Avatar
        name={name}
        src={from === "user" ? userAvatarUrl : undefined}
        isClone={from === "clone"}
        cloneAvatarConfig={cloneAvatarConfig}
        size="xs"
        className="mt-0.5"
      />

      <div className="flex-1">
        <p className="text-[10px] text-white/30 mb-1">
          {name}
        </p>

        <div className="rounded-xl rounded-tl-sm bg-[#4f9fff]/[0.08] border border-[#4f9fff]/[0.12] px-3 py-2">
          <p className="text-[12px] text-white/75 leading-relaxed">
            {message}
          </p>
        </div>
      </div>
    </div>
  );
}
