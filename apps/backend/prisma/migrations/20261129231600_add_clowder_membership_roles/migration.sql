CREATE TYPE "ClowderMemberRole" AS ENUM ('ADMIN', 'MODERATOR', 'MEMBER');

ALTER TABLE "Clowder"
ADD COLUMN "creatorId" TEXT;

ALTER TABLE "ClowderMember"
ADD COLUMN "role" "ClowderMemberRole" NOT NULL DEFAULT 'MEMBER';

WITH first_members AS (
    SELECT DISTINCT ON ("clowderId")
        "clowderId",
        "userId"
    FROM "ClowderMember"
    ORDER BY "clowderId", "joinedAt", "id"
)
UPDATE "Clowder" AS clowder
SET "creatorId" = first_members."userId"
FROM first_members
WHERE clowder."id" = first_members."clowderId";

UPDATE "ClowderMember" AS member
SET "role" = 'ADMIN'
FROM "Clowder" AS clowder
WHERE member."clowderId" = clowder."id"
  AND member."userId" = clowder."creatorId";

CREATE INDEX "Clowder_creatorId_idx" ON "Clowder"("creatorId");

ALTER TABLE "Clowder"
ADD CONSTRAINT "Clowder_creatorId_fkey"
FOREIGN KEY ("creatorId") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
