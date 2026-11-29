CREATE TYPE "ChallengeCategory" AS ENUM (
    'CREATIVE',
    'BRAIN_TEASER',
    'OPINION',
    'HELPING',
    'TRIVIA',
    'CLONE_CHALLENGE'
);

CREATE TYPE "ChallengeContentSource" AS ENUM ('SYSTEM', 'MEMBER');
CREATE TYPE "ChallengeSubmissionSource" AS ENUM ('HUMAN', 'CLONE');

ALTER TABLE "Notification" ADD COLUMN "dedupeKey" TEXT;
CREATE UNIQUE INDEX "Notification_dedupeKey_key" ON "Notification"("dedupeKey");

CREATE TABLE "DailyClowderChallenge" (
    "id" TEXT NOT NULL,
    "clowderId" TEXT NOT NULL,
    "creatorId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" "ChallengeCategory" NOT NULL,
    "requiredWords" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "xpReward" INTEGER NOT NULL DEFAULT 20,
    "source" "ChallengeContentSource" NOT NULL DEFAULT 'SYSTEM',
    "challengeDate" DATE NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DailyClowderChallenge_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ChallengeSubmission" (
    "id" TEXT NOT NULL,
    "challengeId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "source" "ChallengeSubmissionSource" NOT NULL DEFAULT 'HUMAN',
    "xpAwarded" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChallengeSubmission_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ChallengeCloneDraft" (
    "id" TEXT NOT NULL,
    "challengeId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChallengeCloneDraft_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ChallengeHelpfulVote" (
    "id" TEXT NOT NULL,
    "submissionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChallengeHelpfulVote_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ChallengeSubmissionReaction" (
    "id" TEXT NOT NULL,
    "submissionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChallengeSubmissionReaction_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClowderXpTransaction" (
    "id" TEXT NOT NULL,
    "clowderId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "activityType" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "sourceKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClowderXpTransaction_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DailyClowderChallenge_clowderId_challengeDate_key"
    ON "DailyClowderChallenge"("clowderId", "challengeDate");
CREATE INDEX "DailyClowderChallenge_expiresAt_idx"
    ON "DailyClowderChallenge"("expiresAt");
CREATE UNIQUE INDEX "ChallengeSubmission_challengeId_userId_key"
    ON "ChallengeSubmission"("challengeId", "userId");
CREATE INDEX "ChallengeSubmission_challengeId_createdAt_idx"
    ON "ChallengeSubmission"("challengeId", "createdAt");
CREATE INDEX "ChallengeSubmission_userId_createdAt_idx"
    ON "ChallengeSubmission"("userId", "createdAt");
CREATE INDEX "ChallengeCloneDraft_challengeId_userId_expiresAt_idx"
    ON "ChallengeCloneDraft"("challengeId", "userId", "expiresAt");
CREATE UNIQUE INDEX "ChallengeHelpfulVote_submissionId_userId_key"
    ON "ChallengeHelpfulVote"("submissionId", "userId");
CREATE INDEX "ChallengeHelpfulVote_userId_createdAt_idx"
    ON "ChallengeHelpfulVote"("userId", "createdAt");
CREATE UNIQUE INDEX "ChallengeSubmissionReaction_submissionId_userId_key"
    ON "ChallengeSubmissionReaction"("submissionId", "userId");
CREATE INDEX "ChallengeSubmissionReaction_submissionId_idx"
    ON "ChallengeSubmissionReaction"("submissionId");
CREATE UNIQUE INDEX "ClowderXpTransaction_sourceKey_key"
    ON "ClowderXpTransaction"("sourceKey");
CREATE INDEX "ClowderXpTransaction_clowderId_userId_createdAt_idx"
    ON "ClowderXpTransaction"("clowderId", "userId", "createdAt");
CREATE INDEX "ClowderXpTransaction_userId_createdAt_idx"
    ON "ClowderXpTransaction"("userId", "createdAt");

ALTER TABLE "DailyClowderChallenge"
    ADD CONSTRAINT "DailyClowderChallenge_clowderId_fkey"
    FOREIGN KEY ("clowderId") REFERENCES "Clowder"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DailyClowderChallenge"
    ADD CONSTRAINT "DailyClowderChallenge_creatorId_fkey"
    FOREIGN KEY ("creatorId") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ChallengeSubmission"
    ADD CONSTRAINT "ChallengeSubmission_challengeId_fkey"
    FOREIGN KEY ("challengeId") REFERENCES "DailyClowderChallenge"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ChallengeSubmission"
    ADD CONSTRAINT "ChallengeSubmission_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ChallengeCloneDraft"
    ADD CONSTRAINT "ChallengeCloneDraft_challengeId_fkey"
    FOREIGN KEY ("challengeId") REFERENCES "DailyClowderChallenge"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ChallengeCloneDraft"
    ADD CONSTRAINT "ChallengeCloneDraft_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ChallengeHelpfulVote"
    ADD CONSTRAINT "ChallengeHelpfulVote_submissionId_fkey"
    FOREIGN KEY ("submissionId") REFERENCES "ChallengeSubmission"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ChallengeHelpfulVote"
    ADD CONSTRAINT "ChallengeHelpfulVote_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ChallengeSubmissionReaction"
    ADD CONSTRAINT "ChallengeSubmissionReaction_submissionId_fkey"
    FOREIGN KEY ("submissionId") REFERENCES "ChallengeSubmission"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ChallengeSubmissionReaction"
    ADD CONSTRAINT "ChallengeSubmissionReaction_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClowderXpTransaction"
    ADD CONSTRAINT "ClowderXpTransaction_clowderId_fkey"
    FOREIGN KEY ("clowderId") REFERENCES "Clowder"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClowderXpTransaction"
    ADD CONSTRAINT "ClowderXpTransaction_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
