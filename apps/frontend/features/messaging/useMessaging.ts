
"use client";

import { useState, useCallback, useEffect } from "react";
import {
  getConversations,
  sendMessage as sendDirectMessage,
  type DirectMessage,
} from "@/services/api/message.api";
import type {
  Conversation,
  ChatMessage,
  SendMessageInput,
} from "@/types/systems";

function mapMessage(message: DirectMessage): ChatMessage {
  return {
    ...message,
    type: "text",
    attachments: [],
    reactions: [],
  };
}

function mapConversation(
  remote: Awaited<ReturnType<typeof getConversations>>[number]
): Conversation {
  const participant = remote.participant;

  const lastMessage: ChatMessage | null = remote.lastMessage
    ? {
        id: remote.lastMessage.id,
        conversationId: remote.id,
        senderId: remote.lastMessage.senderId,
        senderName:
          remote.lastMessage.senderId === participant.id
            ? participant.displayName
            : "You",
        senderAvatar:
          remote.lastMessage.senderId === participant.id
            ? participant.avatarUrl ?? null
            : null,
        content: remote.lastMessage.content,
        type: "text",
        attachments: [],
        reactions: [],
        isRead: remote.lastMessage.isRead,
        isEdited: false,
        createdAt: remote.lastMessage.createdAt,
        updatedAt: remote.lastMessage.createdAt,
      }
    : null;

  return {
    id: remote.id,
    type: "direct",
    name: participant.displayName,
    avatarUrl: participant.avatarUrl ?? null,
    participants: [
      {
        id: participant.id,
        username: participant.username,
        displayName: participant.displayName,
        avatarUrl: participant.avatarUrl ?? null,
        isOnline: false,
        lastSeen: "",
      },
    ],
    lastMessage,
    unreadCount: remote.unreadCount,
    isTyping: false,
    typingUsers: [],
    isPinned: false,
    isMuted: false,
    updatedAt: remote.updatedAt,
    createdAt: remote.updatedAt,
  };
}

export function useMessaging() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] =
    useState<Conversation | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadConversations() {
      try {
        setError(null);

        const result = await getConversations();
        const mapped = result.map(mapConversation);

        if (!isMounted) return;

        setConversations(mapped);
        setActiveConversation((current) => {
          if (!current) return mapped[0] ?? null;

          return mapped.find((item) => item.id === current.id) ?? mapped[0] ?? null;
        });

        setIsConnected(true);
      } catch (err) {
        if (!isMounted) return;

        setIsConnected(false);
        setError(
          err instanceof Error
            ? err.message
            : "Could not load conversations."
        );
      }
    }

    void loadConversations();

    return () => {
      isMounted = false;
    };
  }, []);

  const selectConversation = useCallback((conversation: Conversation) => {
    setActiveConversation(conversation);

    setConversations((previous) =>
      previous.map((item) =>
        item.id === conversation.id
          ? { ...item, unreadCount: 0 }
          : item
      )
    );
  }, []);

  const sendMessage = useCallback(
    async (input: SendMessageInput): Promise<ChatMessage> => {
      const conversation = conversations.find(
        (item) => item.id === input.conversationId
      );

      if (!conversation || conversation.type !== "direct") {
        throw new Error("This conversation type is not supported.");
      }

      if (input.type && input.type !== "text") {
        throw new Error("Only text messages are currently supported.");
      }

      if (input.attachments?.length) {
        throw new Error("Message attachments are not currently supported.");
      }

      const recipientId = conversation.participants[0]?.id;

      if (!recipientId) {
        throw new Error("Conversation recipient was not found.");
      }

      const response = await sendDirectMessage(
        recipientId,
        input.content.trim()
      );

      const newMessage = mapMessage(response);

      setConversations((previous) =>
        previous.map((item) =>
          item.id === input.conversationId
            ? {
                ...item,
                lastMessage: newMessage,
                updatedAt: newMessage.createdAt,
              }
            : item
        )
      );

      setActiveConversation((previous) =>
        previous?.id === input.conversationId
          ? {
              ...previous,
              lastMessage: newMessage,
              updatedAt: newMessage.createdAt,
            }
          : previous
      );

      return newMessage;
    },
    [conversations]
  );

  const totalUnread = conversations.reduce(
    (sum, conversation) => sum + conversation.unreadCount,
    0
  );

  // These actions are local UI state only; the backend has no such endpoints.
  const pinConversation = useCallback((id: string) => {
    setConversations((previous) =>
      previous.map((item) =>
        item.id === id
          ? { ...item, isPinned: !item.isPinned }
          : item
      )
    );
  }, []);

  const muteConversation = useCallback((id: string) => {
    setConversations((previous) =>
      previous.map((item) =>
        item.id === id
          ? { ...item, isMuted: !item.isMuted }
          : item
      )
    );
  }, []);

  return {
    conversations,
    activeConversation,
    isConnected,
    error,
    totalUnread,
    selectConversation,
    sendMessage,
    pinConversation,
    muteConversation,
  };
}
