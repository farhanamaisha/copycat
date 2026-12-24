CREATE TABLE "ConversationHide" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConversationHide_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ConversationHide_conversationId_userId_key"
ON "ConversationHide"("conversationId", "userId");

CREATE INDEX "ConversationHide_userId_idx"
ON "ConversationHide"("userId");

ALTER TABLE "ConversationHide"
ADD CONSTRAINT "ConversationHide_conversationId_fkey"
FOREIGN KEY ("conversationId") REFERENCES "DirectConversation"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ConversationHide"
ADD CONSTRAINT "ConversationHide_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
