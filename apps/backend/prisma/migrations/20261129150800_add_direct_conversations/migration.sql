CREATE TABLE "DirectConversation" (
    "id" TEXT NOT NULL,
    "pairKey" TEXT NOT NULL,
    "userAId" TEXT NOT NULL,
    "userBId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DirectConversation_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Message" ADD COLUMN "conversationId" TEXT;

WITH "orderedMessages" AS (
    SELECT
        CASE
            WHEN "senderId" COLLATE "C" < "receiverId" COLLATE "C" THEN "senderId"
            ELSE "receiverId"
        END AS "userAId",
        CASE
            WHEN "senderId" COLLATE "C" < "receiverId" COLLATE "C" THEN "receiverId"
            ELSE "senderId"
        END AS "userBId",
        "createdAt",
        "updatedAt"
    FROM "Message"
),
"conversationPairs" AS (
    SELECT
        "userAId",
        "userBId",
        "userAId" || ':' || "userBId" AS "pairKey",
        MIN("createdAt") AS "createdAt",
        MAX("updatedAt") AS "updatedAt"
    FROM "orderedMessages"
    GROUP BY "userAId", "userBId"
)
INSERT INTO "DirectConversation" (
    "id",
    "pairKey",
    "userAId",
    "userBId",
    "createdAt",
    "updatedAt"
)
SELECT
    MD5("pairKey"),
    "pairKey",
    "userAId",
    "userBId",
    "createdAt",
    "updatedAt"
FROM "conversationPairs";

UPDATE "Message" AS message
SET "conversationId" = conversation."id"
FROM "DirectConversation" AS conversation
WHERE conversation."pairKey" =
    CASE
        WHEN message."senderId" COLLATE "C" < message."receiverId" COLLATE "C"
            THEN message."senderId" || ':' || message."receiverId"
        ELSE message."receiverId" || ':' || message."senderId"
    END;

ALTER TABLE "Message" ALTER COLUMN "conversationId" SET NOT NULL;

CREATE UNIQUE INDEX "DirectConversation_pairKey_key" ON "DirectConversation"("pairKey");
CREATE INDEX "DirectConversation_userAId_idx" ON "DirectConversation"("userAId");
CREATE INDEX "DirectConversation_userBId_idx" ON "DirectConversation"("userBId");
CREATE INDEX "Message_conversationId_createdAt_idx" ON "Message"("conversationId", "createdAt");

ALTER TABLE "DirectConversation"
ADD CONSTRAINT "DirectConversation_userAId_fkey"
FOREIGN KEY ("userAId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DirectConversation"
ADD CONSTRAINT "DirectConversation_userBId_fkey"
FOREIGN KEY ("userBId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Message"
ADD CONSTRAINT "Message_conversationId_fkey"
FOREIGN KEY ("conversationId") REFERENCES "DirectConversation"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
