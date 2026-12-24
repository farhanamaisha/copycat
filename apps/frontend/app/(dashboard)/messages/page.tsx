"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Avatar } from "@/components/common/Avatar";
import { cn, formatRelativeTime } from "@/lib/utils";
import {
  chatWithPublicClone,
  deleteCloneChatHistory,
  getCloneChatHistory,
  getCloneConversations,
  type CloneChatConversation,
  type CloneChatMessage,
} from "@/services/api/ai.api";
import {
  getConversations,
  getMessages,
  openConversation,
  sendMessage,
  deleteDirectConversation,
  deleteDirectMessage,
  type Conversation as DirectConversation,
  type DirectMessage,
} from "@/services/api/message.api";
import { getCloneByUserId } from "@/services/api/clone.api";
import { getUserByUsername } from "@/services/api/user.api";
import { getConnectionStatus } from "@/services/api/social.api";
import { useCurrentUser } from "@/hooks/useDashboard";

interface ConversationItem {
  id: string;
  type: "direct" | "clone";
  name: string;
  avatarUrl: string | null;
  cloneAvatarConfig?: string | null;
  participantId?: string;
  participantUsername?: string;
  cloneOwnerId?: string;
  ownerUsername?: string;
  ownerName?: string;
  isOwnClone?: boolean;
  lastMessage: string | null;
  lastTime: string | null;
  unreadCount: number;
}

interface VisibleMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderUsername: string;
  senderAvatar: string | null;
  senderCloneAvatarConfig?: string | null;
  content: string;
  createdAt: string;
  isRead: boolean;
  isMine: boolean;
}

function getLastConversationStorageKey(userId: string): string {
  return `copycat:last-message-conversation:${userId}`;
}

function getLastConversationId(userId: string): string | null {
  try {
    return window.localStorage.getItem(getLastConversationStorageKey(userId));
  } catch (error) {
    console.warn("Could not restore the last conversation:", error);
    return null;
  }
}

function saveLastConversationId(userId: string, conversationId: string): void {
  try {
    window.localStorage.setItem(
      getLastConversationStorageKey(userId),
      conversationId,
    );
  } catch (error) {
    console.warn("Could not save the last conversation:", error);
  }
}

function clearLastConversationId(userId: string, conversationId: string): void {
  try {
    if (
      window.localStorage.getItem(getLastConversationStorageKey(userId)) ===
      conversationId
    ) {
      window.localStorage.removeItem(getLastConversationStorageKey(userId));
    }
  } catch (error) {
    console.warn("Could not clear the last conversation:", error);
  }
}

function mapDirectConversation(
  conversation: DirectConversation,
): ConversationItem {
  return {
    id: conversation.id,
    type: "direct",
    name:
      conversation.participant.displayName ||
      conversation.participant.username,
    avatarUrl: conversation.participant.avatarUrl ?? null,
    participantId: conversation.participant.id,
    participantUsername: conversation.participant.username,
    lastMessage: conversation.lastMessage?.content ?? null,
    lastTime: conversation.lastMessage?.createdAt ?? null,
    unreadCount: conversation.unreadCount,
  };
}

function mapCloneConversation(
  conversation: CloneChatConversation,
): ConversationItem {
  return {
    id: `clone:${conversation.cloneOwnerId}`,
    type: "clone",
    name: conversation.cloneName,
    avatarUrl: conversation.cloneAvatarUrl ?? null,
    cloneAvatarConfig: conversation.cloneAvatarConfig ?? null,
    cloneOwnerId: conversation.cloneOwnerId,
    ownerUsername: conversation.ownerUsername,
    ownerName: conversation.ownerName,
    isOwnClone: conversation.isOwnClone,
    lastMessage: conversation.lastMessage,
    lastTime: conversation.lastMessageAt,
    unreadCount: 0,
  };
}

function createOwnCloneConversation(
  clone: {
    name: string;
    avatarUrl?: string | null;
    avatarConfig?: string | null;
  },
  userId: string,
  userName: string,
  userUsername: string,
): ConversationItem {
  return {
    id: `clone:${userId}`,
    type: "clone",
    name: clone.name,
    avatarUrl: clone.avatarUrl ?? null,
    cloneAvatarConfig: clone.avatarConfig ?? null,
    cloneOwnerId: userId,
    ownerUsername: userUsername,
    ownerName: userName,
    isOwnClone: true,
    lastMessage: null,
    lastTime: null,
    unreadCount: 0,
  };
}

function mapDirectMessage(
  message: DirectMessage,
  currentUserId: string,
): VisibleMessage {
  return {
    id: message.id,
    senderId: message.senderId,
    senderName: message.senderName,
    senderUsername: message.senderUsername,
    senderAvatar: message.senderAvatar,
    content: message.content,
    createdAt: message.createdAt,
    isRead: message.isRead,
    isMine: message.senderId === currentUserId,
  };
}

function mapCloneMessages(
  history: CloneChatMessage[],
  conversation: ConversationItem,
  currentUser: {
    id: string;
    displayName: string | null;
    username: string;
    avatarUrl?: string | null;
  },
): VisibleMessage[] {
  const cloneOwnerId = conversation.cloneOwnerId;
  if (!cloneOwnerId) {
    throw new Error("The Clone owner is unavailable.");
  }

  return history.map((message) => {
    const isMine = message.from === "user";
    return {
      id: message.id,
      senderId: isMine ? currentUser.id : cloneOwnerId,
      senderName: isMine
        ? currentUser.displayName || currentUser.username
        : conversation.name,
      senderUsername: isMine
        ? currentUser.username
        : conversation.ownerUsername ?? "",
      senderAvatar: isMine
        ? currentUser.avatarUrl ?? null
        : null,
      senderCloneAvatarConfig: isMine
        ? null
        : conversation.cloneAvatarConfig ?? null,
      content: message.text,
      createdAt: message.createdAt,
      isRead: true,
      isMine,
    };
  });
}

function appendUniqueMessages(
  existing: VisibleMessage[],
  additions: VisibleMessage[],
): VisibleMessage[] {
  const knownIds = new Set(existing.map((message) => message.id));
  const merged = [
    ...existing,
    ...additions.filter((message) => !knownIds.has(message.id)),
  ];

  return merged.sort(
    (left, right) =>
      left.createdAt.localeCompare(right.createdAt) ||
      left.id.localeCompare(right.id),
  );
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100dvh-120px)] items-center justify-center text-sm text-white/40 lg:h-[calc(100dvh-56px)]">
          Loading conversations...
        </div>
      }
    >
      <MessagesContent />
    </Suspense>
  );
}

function keepMessagesIfUnchanged(
  current: VisibleMessage[] | undefined,
  incoming: VisibleMessage[],
): VisibleMessage[] {
  if (
    current &&
    current.length === incoming.length &&
    current.every((message, index) => {
      const next = incoming[index];
      return (
        message.id === next.id &&
        message.content === next.content &&
        message.isRead === next.isRead
      );
    })
  ) {
    return current;
  }

  return incoming;
}

function MessagesContent() {
  const searchParams = useSearchParams();
  const conversationIdFromUrl = searchParams.get("conversationId");
  const cloneOwnerIdFromUrl = searchParams.get("cloneUserId");
  const usernameFromUrl = searchParams.get("username");
  const legacyUserIdFromUrl = searchParams.get("userId");
  const { user, clone, isLoading: profileLoading } = useCurrentUser();

  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(
    () =>
      conversationIdFromUrl ??
      (cloneOwnerIdFromUrl ? `clone:${cloneOwnerIdFromUrl}` : null),
  );
  const activeIdRef = useRef(activeId);
  const [messages, setMessages] = useState<
    Record<string, VisibleMessage[]>
  >({});
  const [search, setSearch] = useState("");
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [deletingMessageId, setDeletingMessageId] = useState<string | null>(null);
  const [deletingConversationId, setDeletingConversationId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const bottomRef = useRef<HTMLDivElement>(null);
  const messageListRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const isSendingRef = useRef(false);
  const shouldAutoScrollRef = useRef(true);
  const conversationLoadRequestRef = useRef(0);

  const active = conversations.find((item) => item.id === activeId);
  const activeType = active?.type;
  const activeCloneOwnerId = active?.cloneOwnerId;
  const currentMessages = useMemo(
    () => (activeId ? messages[activeId] ?? [] : []),
    [activeId, messages],
  );
  const selfMessageError =
    legacyUserIdFromUrl && legacyUserIdFromUrl === user?.id
      ? "You cannot start a conversation with yourself."
      : null;

  const filteredConversations = useMemo(() => {
    const query = search.trim().toLowerCase();
    return query
      ? conversations.filter((conversation) =>
          `${conversation.name} ${conversation.ownerName ?? ""}`
            .toLowerCase()
            .includes(query),
        )
      : conversations;
  }, [conversations, search]);

  const loadConversations = useCallback(async () => {
    if (!user) return;

    const requestId = ++conversationLoadRequestRef.current;
    try {
      const [directData, cloneData] = await Promise.all([
        getConversations(),
        getCloneConversations(),
      ]);
      if (requestId !== conversationLoadRequestRef.current) return;
      const directItems = directData.map(mapDirectConversation);
      const cloneItems = cloneData.map(mapCloneConversation);

      if (clone) {
        const ownClone = createOwnCloneConversation(
          clone,
          user.id,
          user.displayName || user.username,
          user.username,
        );
        const currentOwnClone = cloneItems.find(
          (item) => item.cloneOwnerId === user.id,
        );
        if (currentOwnClone) {
          Object.assign(currentOwnClone, {
            name: ownClone.name,
            avatarUrl: ownClone.avatarUrl,
            cloneAvatarConfig: ownClone.cloneAvatarConfig,
            ownerName: ownClone.ownerName,
            ownerUsername: ownClone.ownerUsername,
            isOwnClone: true,
          });
        } else {
          cloneItems.unshift(ownClone);
        }

      }

      let requestedClone: ConversationItem | null = null;
      if (cloneOwnerIdFromUrl && usernameFromUrl) {
        const [remoteClone, owner, connection] = await Promise.all([
          getCloneByUserId(cloneOwnerIdFromUrl),
          getUserByUsername(usernameFromUrl),
          cloneOwnerIdFromUrl === user.id
            ? Promise.resolve(null)
            : getConnectionStatus(cloneOwnerIdFromUrl),
        ]);
        if (requestId !== conversationLoadRequestRef.current) return;
        if (owner.id !== cloneOwnerIdFromUrl || remoteClone.userId !== owner.id) {
          throw new Error("The requested Clone does not match this profile.");
        }
        if (
          owner.id !== user.id &&
          connection?.data.status !== "ACCEPTED"
        ) {
          throw new Error("Connect with this user to chat with their Clone.");
        }

        requestedClone = {
          id: `clone:${owner.id}`,
          type: "clone",
          name: remoteClone.name,
          avatarUrl: remoteClone.avatarUrl ?? null,
          cloneAvatarConfig: remoteClone.avatarConfig ?? null,
          cloneOwnerId: owner.id,
          ownerUsername: owner.username,
          ownerName: owner.displayName || owner.username,
          isOwnClone: owner.id === user.id,
          lastMessage: null,
          lastTime: null,
          unreadCount: 0,
        };
        const existing = cloneItems.find(
          (item) => item.cloneOwnerId === owner.id,
        );
        if (existing) {
          Object.assign(existing, {
            ...requestedClone,
            lastMessage: existing.lastMessage,
            lastTime: existing.lastTime,
          });
        } else {
          cloneItems.unshift(requestedClone);
        }
      }

      let legacyDirect: ConversationItem | null = null;
      if (
        legacyUserIdFromUrl &&
        legacyUserIdFromUrl !== user.id &&
        !directItems.some(
          (item) => item.participantId === legacyUserIdFromUrl,
        )
      ) {
        const opened = await openConversation(legacyUserIdFromUrl);
        if (requestId !== conversationLoadRequestRef.current) return;
        legacyDirect = mapDirectConversation(opened);
        directItems.unshift(legacyDirect);
      }

      const items = [...cloneItems, ...directItems];
      setConversations(items);
      setError(null);

      const currentId = activeIdRef.current;
      const savedId = getLastConversationId(user.id);
      const nextActiveId =
        conversationIdFromUrl &&
        items.some((item) => item.id === conversationIdFromUrl)
          ? conversationIdFromUrl
          : requestedClone?.id ??
            legacyDirect?.id ??
            (savedId && items.some((item) => item.id === savedId)
              ? savedId
              : null) ??
            (currentId && items.some((item) => item.id === currentId)
              ? currentId
              : cloneItems[0]?.id ?? directItems[0]?.id ?? null);
      setIsLoadingMessages(Boolean(nextActiveId));
      activeIdRef.current = nextActiveId;
      setActiveId(nextActiveId);
      if (nextActiveId) saveLastConversationId(user.id, nextActiveId);
    } catch (loadError) {
      if (requestId === conversationLoadRequestRef.current) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Could not load conversations.",
        );
      }
    } finally {
      if (requestId === conversationLoadRequestRef.current) {
        setIsLoading(false);
      }
    }
  }, [
    clone,
    conversationIdFromUrl,
    cloneOwnerIdFromUrl,
    legacyUserIdFromUrl,
    user,
    usernameFromUrl,
  ]);

  useEffect(() => {
    if (profileLoading || !user) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) return loadConversations();
    });

    return () => {
      cancelled = true;
      conversationLoadRequestRef.current += 1;
    };
  }, [loadConversations, profileLoading, reloadKey, user]);

  useEffect(() => {
    if (!activeId || !user || !activeType) return;
    if (messages[activeId] !== undefined) return;

    let cancelled = false;

    const loadMessages = async () => {
      try {
        if (activeType === "direct") {
          const directMessages = await getMessages(activeId);
          if (cancelled) return;
          setMessages((current) => ({
            ...current,
            [activeId]: directMessages.map((message) =>
              mapDirectMessage(message, user.id),
            ),
          }));
        } else if (activeId && activeCloneOwnerId) {
          const history = await getCloneChatHistory(activeCloneOwnerId);
          if (cancelled) return;
          const conversation = conversations.find(
            (item) => item.id === activeId,
          );
          if (!conversation) return;
          setMessages((current) => ({
            ...current,
            [activeId]: mapCloneMessages(history, conversation, user),
          }));
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load messages.",
          );
        }
      } finally {
        if (!cancelled) setIsLoadingMessages(false);
      }
    };

    void loadMessages();
    return () => {
      cancelled = true;
    };
  }, [
    activeCloneOwnerId,
    activeId,
    activeType,
    conversations,
    messages,
    user,
  ]);

  useEffect(() => {
    if (!user) return;

    let cancelled = false;
    let polling = false;

    const poll = async () => {
      if (polling) return;
      polling = true;
      try {
        let updatedMessages: VisibleMessage[] | null = null;
        if (activeId && activeType === "direct") {
          const result = await getMessages(activeId);
          updatedMessages = result.map((message) =>
            mapDirectMessage(message, user.id),
          );
        } else if (activeCloneOwnerId) {
          const history = await getCloneChatHistory(activeCloneOwnerId);
          const conversation = conversations.find(
            (item) => item.id === activeId,
          );
          if (conversation) {
            updatedMessages = mapCloneMessages(history, conversation, user);
          }
        }

        const [directData, cloneData] = await Promise.all([
          getConversations(),
          getCloneConversations(),
        ]);
        if (cancelled) return;

        if (activeId && updatedMessages) {
          setMessages((current) => ({
            ...current,
            [activeId]: keepMessagesIfUnchanged(
              current[activeId],
              updatedMessages!,
            ),
          }));
        }

        const freshDirect = directData.map(mapDirectConversation);
        const freshClones = cloneData.map(mapCloneConversation);
        if (clone) {
          const ownClone = createOwnCloneConversation(
            clone,
            user.id,
            user.displayName || user.username,
            user.username,
          );
          const existingOwn = freshClones.find(
            (item) => item.cloneOwnerId === user.id,
          );
          if (existingOwn) {
            Object.assign(existingOwn, {
              name: ownClone.name,
              avatarUrl: ownClone.avatarUrl,
              cloneAvatarConfig: ownClone.cloneAvatarConfig,
              ownerName: ownClone.ownerName,
              ownerUsername: ownClone.ownerUsername,
              isOwnClone: true,
            });
          } else {
            freshClones.unshift(ownClone);
          }
        }
        setConversations((current) => {
          const notYetPersistedClones = current.filter(
            (item) =>
              item.type === "clone" &&
              !freshClones.some(
                (fresh) => fresh.cloneOwnerId === item.cloneOwnerId,
              ),
          );
          return [...notYetPersistedClones, ...freshClones, ...freshDirect];
        });
      } catch (pollError) {
        if (!cancelled) {
          setError(
            pollError instanceof Error
              ? pollError.message
              : "Could not refresh messages.",
          );
        }
      } finally {
        polling = false;
      }
    };

    const intervalId = window.setInterval(() => void poll(), 5000);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [
    activeCloneOwnerId,
    activeId,
    activeType,
    clone,
    conversations,
    user,
  ]);

  useEffect(() => {
    if (!activeId || !shouldAutoScrollRef.current) return;
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeId, currentMessages]);

  function selectConversation(conversationId: string) {
    shouldAutoScrollRef.current = true;
    setIsLoadingMessages(true);
    setMessages((current) => {
      const next = { ...current };
      delete next[conversationId];
      return next;
    });
    activeIdRef.current = conversationId;
    setActiveId(conversationId);
    if (user) saveLastConversationId(user.id, conversationId);
    setInput("");
    setError(null);
  }

  function handleMessageListScroll() {
    const container = messageListRef.current;
    if (!container) return;

    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    shouldAutoScrollRef.current = distanceFromBottom < 80;
  }

  async function handleSend() {
    const content = input.trim();
    const selected = conversations.find((item) => item.id === activeId);
    if (
      !content ||
      !selected ||
      isSendingRef.current ||
      content.length > (selected.type === "clone" ? 2000 : 5000)
    ) {
      return;
    }

    if (!user) {
      setError("Sign in to send messages.");
      return;
    }

    isSendingRef.current = true;
    shouldAutoScrollRef.current = true;
    setError(null);
    setIsSending(true);

    try {
      if (selected.type === "clone") {
        if (!selected.cloneOwnerId) {
          throw new Error("The Clone owner is unavailable.");
        }

        const response = await chatWithPublicClone(
          selected.cloneOwnerId,
          content,
        );
        const confirmedMessages: VisibleMessage[] = [
          {
            id: response.data.userMessage.id,
            senderId: user.id,
            senderName: user.displayName || user.username,
            senderUsername: user.username,
            senderAvatar: user.avatarUrl ?? null,
            content: response.data.userMessage.content,
            createdAt: response.data.userMessage.createdAt,
            isRead: true,
            isMine: true,
          },
          {
            id: response.data.cloneMessage.id,
            senderId: response.data.cloneId,
            senderName: selected.name,
            senderUsername: selected.ownerUsername ?? "",
            senderAvatar: selected.avatarUrl,
            content: response.data.cloneMessage.content,
            createdAt: response.data.cloneMessage.createdAt,
            isRead: true,
            isMine: false,
          },
        ];

        setMessages((current) => ({
          ...current,
          [selected.id]: appendUniqueMessages(
            current[selected.id] ?? [],
            confirmedMessages,
          ),
        }));
        const latest = confirmedMessages[confirmedMessages.length - 1];
        setConversations((current) =>
          current.map((conversation) =>
            conversation.id === selected.id
              ? {
                  ...conversation,
                  lastMessage: latest.content,
                  lastTime: latest.createdAt,
                }
              : conversation,
          ),
        );
      } else {
        if (!selected.participantId) {
          throw new Error("The conversation recipient is unavailable.");
        }

        const sentMessage = await sendMessage(
          selected.participantId,
          content,
        );
        const confirmedMessage = mapDirectMessage(sentMessage, user.id);
        setMessages((current) => ({
          ...current,
          [selected.id]: appendUniqueMessages(
            current[selected.id] ?? [],
            [confirmedMessage],
          ),
        }));
        setConversations((current) =>
          current.map((conversation) =>
            conversation.id === selected.id
              ? {
                  ...conversation,
                  lastMessage: sentMessage.content,
                  lastTime: sentMessage.createdAt,
                  unreadCount: 0,
                }
              : conversation,
          ),
        );
      }

      setInput("");
    } catch (sendError) {
      setError(
        sendError instanceof Error
          ? sendError.message
          : "Could not send the message.",
      );
    } finally {
      isSendingRef.current = false;
      setIsSending(false);
      inputRef.current?.focus();
    }
  }

  async function handleDeleteMessage(message: VisibleMessage) {
    if (
      !active ||
      active.type !== "direct" ||
      !message.isMine ||
      deletingMessageId
    ) {
      return;
    }
    if (!window.confirm("Delete this message? This cannot be undone.")) return;

    setDeletingMessageId(message.id);
    setError(null);
    try {
      await deleteDirectMessage(active.id, message.id);
      const remainingMessages = currentMessages.filter(
        (item) => item.id !== message.id,
      );
      setMessages((current) => ({
        ...current,
        [active.id]: (current[active.id] ?? []).filter(
          (item) => item.id !== message.id,
        ),
      }));
      const latestMessage = remainingMessages[remainingMessages.length - 1];
      setConversations((current) =>
        current.map((conversation) =>
          conversation.id === active.id
            ? {
                ...conversation,
                lastMessage: latestMessage?.content ?? null,
                lastTime: latestMessage?.createdAt ?? null,
              }
            : conversation,
        ),
      );
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Could not delete the message.",
      );
    } finally {
      setDeletingMessageId(null);
    }
  }

  async function handleDeleteConversation(conversation: ConversationItem) {
    if (deletingConversationId) return;
    const confirmation =
      conversation.type === "direct"
        ? "Remove this chat from your inbox? The other person will keep their chat history."
        : "Delete this Clone chat and its history? Only you can see this conversation.";
    if (!window.confirm(confirmation)) return;

    setDeletingConversationId(conversation.id);
    setError(null);
    try {
      if (conversation.type === "direct") {
        await deleteDirectConversation(conversation.id);
      } else if (conversation.cloneOwnerId) {
        await deleteCloneChatHistory(conversation.cloneOwnerId);
      } else {
        throw new Error("The Clone owner is unavailable.");
      }

      setConversations((current) =>
        current.filter((item) => item.id !== conversation.id),
      );
      setMessages((current) => {
        const next = { ...current };
        delete next[conversation.id];
        return next;
      });
      if (user) clearLastConversationId(user.id, conversation.id);
      if (activeIdRef.current === conversation.id) {
        activeIdRef.current = null;
        setActiveId(null);
        setIsLoadingMessages(false);
      }
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Could not delete this chat.",
      );
    } finally {
      setDeletingConversationId(null);
    }
  }

  if (profileLoading || isLoading) {
    return (
      <div className="flex h-[calc(100dvh-56px)] items-center justify-center text-sm text-white/40">
        Loading conversations...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex h-[calc(100dvh-56px)] items-center justify-center text-sm text-white/40">
        Sign in to view your messages.
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-120px)] min-h-0 w-full overflow-hidden lg:h-[calc(100dvh-56px)]">
      <aside
        className={cn(
          "w-full shrink-0 flex-col border-r border-white/[0.06] md:flex md:w-[280px]",
          active ? "hidden" : "flex",
        )}
      >
        <div className="border-b border-white/[0.06] px-4 py-4">
          <h1 className="mb-3 text-[15px] font-bold text-white">Messages</h1>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search conversations"
            aria-label="Search conversations"
            className="w-full rounded-[9px] border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-[13px] text-white outline-none placeholder:text-white/25"
          />
        </div>

        <div className="flex-1 divide-y divide-white/[0.03] overflow-y-auto">
          {filteredConversations.map((conversation) => (
            <div
              key={conversation.id}
              className={cn(
                "flex w-full items-center gap-3 px-4 py-3.5 transition-colors hover:bg-white/[0.03]",
                activeId === conversation.id && "bg-[#4f9fff]/[0.08]",
              )}
            >
              {conversation.type === "direct" &&
              conversation.participantUsername ? (
                <Link
                  href={`/profile/${encodeURIComponent(conversation.participantUsername)}`}
                  aria-label={`View ${conversation.name}'s profile`}
                  className="shrink-0 rounded-full"
                >
                  <Avatar
                    src={conversation.avatarUrl}
                    name={conversation.name}
                    size="md"
                  />
                </Link>
              ) : conversation.ownerUsername ? (
                <Link
                  href={`/profile/${encodeURIComponent(conversation.ownerUsername)}`}
                  aria-label={`View ${conversation.ownerName ?? conversation.name}'s profile`}
                  className="shrink-0 rounded-full"
                >
                  <Avatar
                    src={conversation.avatarUrl}
                    name={conversation.name}
                    size="md"
                    isClone
                    cloneAvatarConfig={conversation.cloneAvatarConfig}
                  />
                </Link>
              ) : (
                <Avatar
                  src={conversation.avatarUrl}
                  name={conversation.name}
                  size="md"
                  isClone={conversation.type === "clone"}
                  cloneAvatarConfig={conversation.cloneAvatarConfig}
                />
              )}
              <button
                type="button"
                onClick={() => selectConversation(conversation.id)}
                disabled={isSending}
                className="min-w-0 flex-1 text-left disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-[13px] font-semibold text-white">
                    {conversation.name}
                  </span>
                  {conversation.lastTime && (
                    <span className="shrink-0 text-[10px] text-white/30">
                      {formatRelativeTime(conversation.lastTime)}
                    </span>
                  )}
                </span>
                <span className="mt-1 flex items-center justify-between gap-2">
                  <span className="truncate text-[12px] text-white/40">
                    {conversation.type === "clone"
                      ? conversation.isOwnClone
                        ? "Your Clone"
                        : `Clone by ${conversation.ownerName}`
                      : conversation.lastMessage || "No messages yet"}
                  </span>
                  {conversation.type === "direct" &&
                    conversation.unreadCount > 0 && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#4f9fff] px-1 text-[10px] font-bold text-white">
                        {conversation.unreadCount}
                      </span>
                    )}
                </span>
                {conversation.type === "clone" &&
                  conversation.lastMessage && (
                    <span className="mt-1 block truncate text-[11px] text-white/30">
                      {conversation.lastMessage}
                    </span>
                  )}
              </button>
              <button
                  type="button"
                  onClick={() => void handleDeleteConversation(conversation)}
                  disabled={deletingConversationId !== null}
                  aria-label={`Delete ${conversation.name} chat`}
                  title="Delete chat"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white/35 transition-colors hover:bg-red-400/10 hover:text-red-300 disabled:opacity-40"
              >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    className="h-4 w-4"
                  >
                    <path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" />
                  </svg>
              </button>
            </div>
          ))}
          {filteredConversations.length === 0 && !error && (
            <p className="px-4 py-10 text-center text-[12px] text-white/35">
              No conversations yet.
            </p>
          )}
        </div>
      </aside>

      <section
        className={cn(
          "min-w-0 flex-1 flex-col",
          active ? "flex" : "hidden md:flex",
        )}
      >
        {active ? (
          <>
            <header className="flex items-center gap-3 border-b border-white/[0.06] px-4 py-3 md:px-5 md:py-4">
              <button
                onClick={() => {
                  activeIdRef.current = null;
                  setActiveId(null);
                  setIsLoadingMessages(false);
                }}
                className="rounded-md px-2 py-1 text-[12px] text-white/55 hover:bg-white/[0.06] hover:text-white md:hidden"
                aria-label="Back to conversations"
              >
                Back
              </button>
              {(active.participantUsername || active.ownerUsername) ? (
                <Link
                  href={`/profile/${encodeURIComponent(active.participantUsername ?? active.ownerUsername ?? "")}`}
                  aria-label={`View ${active.type === "clone" ? active.ownerName ?? active.name : active.name}'s profile`}
                  className="shrink-0 rounded-full"
                >
                  <Avatar
                    src={active.avatarUrl}
                    name={active.name}
                    size="sm"
                    isClone={active.type === "clone"}
                    cloneAvatarConfig={active.cloneAvatarConfig}
                  />
                </Link>
              ) : (
                <Avatar
                  src={active.avatarUrl}
                  name={active.name}
                  size="sm"
                  isClone={active.type === "clone"}
                  cloneAvatarConfig={active.cloneAvatarConfig}
                />
              )}
              <div className="min-w-0">
                {active.participantUsername || active.ownerUsername ? (
                  <Link
                    href={`/profile/${encodeURIComponent(active.participantUsername ?? active.ownerUsername ?? "")}`}
                    className="block truncate text-[14px] font-semibold text-white hover:text-[#7cb4ff]"
                  >
                    {active.name}
                  </Link>
                ) : (
                  <h2 className="truncate text-[14px] font-semibold text-white">
                    {active.name}
                  </h2>
                )}
                <p className="truncate text-[11px] text-white/35">
                  {active.type === "clone"
                    ? active.isOwnClone
                      ? "Your AI Clone"
                      : `Clone by ${active.ownerName}`
                    : "Direct message"}
                </p>
              </div>
            </header>

            {(error || selfMessageError) && (
              <div className="mx-4 mt-3 flex items-center justify-between gap-3 rounded-xl border border-red-400/20 bg-red-400/[0.06] px-4 py-2.5">
                <p role="alert" className="text-[12px] text-red-400">
                  {error ?? selfMessageError}
                </p>
                <button
                  onClick={() => {
                    setError(null);
                    setIsLoadingMessages(true);
                    setMessages((current) => {
                      const next = { ...current };
                      delete next[active.id];
                      return next;
                    });
                    setReloadKey((value) => value + 1);
                  }}
                  className="shrink-0 text-[11px] text-red-300 hover:text-red-200"
                >
                  Retry
                </button>
              </div>
            )}

            <div
              ref={messageListRef}
              onScroll={handleMessageListScroll}
              className="flex-1 space-y-3 overflow-y-auto px-4 py-4 md:px-5"
              aria-live="polite"
              aria-label="Conversation messages"
            >
              {isLoadingMessages ? (
                <p className="py-8 text-center text-xs text-white/40">
                  Loading messages...
                </p>
              ) : currentMessages.length === 0 ? (
                <div className="flex h-full items-center justify-center text-center text-[13px] text-white/40">
                  Start the conversation.
                </div>
              ) : (
                currentMessages.map((message) => (
                  <div
                    key={message.id}
                    className={cn(
                      "flex items-end gap-2",
                      message.isMine ? "justify-end" : "justify-start",
                    )}
                  >
                    {!message.isMine && (
                      message.senderUsername ? (
                        <Link
                          href={`/profile/${encodeURIComponent(message.senderUsername)}`}
                          aria-label={`View ${message.senderName}'s profile`}
                          className="shrink-0 rounded-full"
                        >
                          <Avatar
                            src={message.senderAvatar}
                            name={message.senderName}
                            size="xs"
                            isClone={active.type === "clone"}
                            cloneAvatarConfig={
                              message.senderCloneAvatarConfig ??
                              active.cloneAvatarConfig
                            }
                          />
                        </Link>
                      ) : (
                        <Avatar
                          src={message.senderAvatar}
                          name={message.senderName}
                          size="xs"
                          isClone={active.type === "clone"}
                          cloneAvatarConfig={
                            message.senderCloneAvatarConfig ??
                            active.cloneAvatarConfig
                          }
                        />
                      )
                    )}
                    <div
                      className={cn(
                        "group relative max-w-[85%] rounded-2xl px-4 py-2.5 text-[13px] leading-relaxed sm:max-w-[75%]",
                        message.isMine
                          ? "rounded-br-sm bg-gradient-to-br from-[#4f9fff] to-[#7c6dfa] text-white"
                          : "rounded-bl-sm border border-white/[0.08] bg-white/[0.06] text-white/80",
                      )}
                    >
                      {message.content}
                      <p className="mt-1 text-[10px] text-white/40">
                        {formatRelativeTime(message.createdAt)}
                        {message.isMine && (
                          <span className="ml-1">
                            {message.isRead ? "✓✓" : "✓"}
                          </span>
                        )}
                      </p>
                      {active.type === "direct" && message.isMine && (
                        <button
                          type="button"
                          aria-label="Delete message"
                          title="Delete message"
                          disabled={deletingMessageId === message.id}
                          onClick={() => void handleDeleteMessage(message)}
                          className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full border border-white/10 bg-[#151522] text-[11px] text-white/50 transition hover:text-red-300 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 disabled:opacity-50"
                        >
                          {deletingMessageId === message.id ? "…" : "✕"}
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
              <div ref={bottomRef} />
            </div>

            <div className="border-t border-white/[0.06] px-4 py-3 md:px-5 md:py-4">
              <div className="flex items-center gap-3 rounded-xl border border-white/[0.1] bg-white/[0.03] px-4 py-3">
                <input
                  ref={inputRef}
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      void handleSend();
                    }
                  }}
                  placeholder={`Message ${active.name}...`}
                  aria-label={`Message ${active.name}`}
                  maxLength={active.type === "clone" ? 2000 : 5000}
                  disabled={isSending}
                  className="min-w-0 flex-1 bg-transparent text-[13px] text-white outline-none placeholder:text-white/25 disabled:opacity-50"
                />
                <button
                  onClick={() => void handleSend()}
                  disabled={!input.trim() || isSending}
                  className="rounded-lg bg-[#4f9fff]/20 px-3 py-1.5 text-[12px] font-medium text-[#79b5ff] transition-colors hover:bg-[#4f9fff]/30 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {isSending ? "Sending..." : "Send"}
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center text-[13px] text-white/35">
            {error || selfMessageError ? (
              <div className="text-center">
                <p role="alert" className="mb-3 text-red-400">
                  {error ?? selfMessageError}
                </p>
                <button
                  onClick={() => setReloadKey((value) => value + 1)}
                  className="text-[#79b5ff] hover:text-white"
                >
                  Retry
                </button>
              </div>
            ) : (
              "Select a conversation to start messaging."
            )}
          </div>
        )}
      </section>
    </div>
  );
}
