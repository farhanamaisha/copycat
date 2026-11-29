import { apiClient } from "./client";

export type ChallengeCategory =
  | "CREATIVE"
  | "BRAIN_TEASER"
  | "OPINION"
  | "HELPING"
  | "TRIVIA"
  | "CLONE_CHALLENGE";

export type ChallengeSubmissionSource = "HUMAN" | "CLONE";

export interface ChallengeSubmission {
  id: string;
  userId: string;
  content: string;
  source: ChallengeSubmissionSource;
  xpEarned: number;
  createdAt: string;
  updatedAt: string;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
  helpfulCount: number;
  hasMarkedHelpful: boolean;
  reactions: Array<{
    type: string;
    count: number;
    hasReacted: boolean;
  }>;
}

export interface DailyClowderChallenge {
  id: string;
  clowderId: string;
  title: string;
  description: string;
  category: ChallengeCategory;
  requiredWords: string[];
  xpReward: number;
  source: "SYSTEM" | "MEMBER";
  challengeDate: string;
  expiresAt: string;
  createdAt: string;
  participationCount: number;
  completedCount: number;
  participationPercent: number;
  isExpired: boolean;
}

export interface TodayChallengeResponse {
  clowder: {
    id: string;
    slug: string;
    name: string;
    description: string | null;
  };
  challenge: DailyClowderChallenge;
  mySubmission: ChallengeSubmission | null;
  submissions: ChallengeSubmission[];
  stats: {
    membersCount: number;
    participantsCount: number;
    completionPercent: number;
  };
}

export interface ChallengeRankMember {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  totalXp: number;
  periodXp: number;
  helpfulVotes: number;
  rank: string;
}

export interface ChallengeLeaderboardResponse {
  period: "weekly" | "all-time";
  members: ChallengeRankMember[];
  mostHelpful: ChallengeRankMember[];
  personalProgress: {
    rank: string;
    totalXp: number;
    nextRank: string | null;
    nextRankXp: number | null;
    xpToNextRank: number;
    progressPercent: number;
    periodXp: number;
    helpfulVotes: number;
    completedChallenges: number;
    participationStreak: number;
  };
  recentXp: Array<{
    id: string;
    amount: number;
    activityType: string;
    reason: string;
    createdAt: string;
  }>;
}

export interface ChallengeHistoryItem extends DailyClowderChallenge {
  submissions: ChallengeSubmission[];
}

export async function getTodayClowderChallenge(
  slug: string,
): Promise<TodayChallengeResponse> {
  return apiClient.get(
    `/clowders/${encodeURIComponent(slug)}/challenges/today`,
  );
}

export async function updateTodayClowderChallenge(
  slug: string,
  data: {
    title?: string;
    description?: string;
    category?: ChallengeCategory;
    requiredWords?: string[];
  },
): Promise<TodayChallengeResponse> {
  return apiClient.patch(
    `/clowders/${encodeURIComponent(slug)}/challenges/today`,
    data,
  );
}

export async function getClowderChallengeHistory(
  slug: string,
): Promise<ChallengeHistoryItem[]> {
  return apiClient.get(
    `/clowders/${encodeURIComponent(slug)}/challenges/history`,
  );
}

export async function getClowderChallengeLeaderboard(
  slug: string,
  period: "weekly" | "all-time",
): Promise<ChallengeLeaderboardResponse> {
  return apiClient.get(
    `/clowders/${encodeURIComponent(slug)}/challenges/leaderboard?period=${period}`,
  );
}

export async function saveChallengeSubmission(
  slug: string,
  challengeId: string,
  data: {
    content: string;
    source: ChallengeSubmissionSource;
    cloneDraftId?: string;
  },
): Promise<{
  submission: ChallengeSubmission;
  xpEarned: number;
  personalProgress: ChallengeLeaderboardResponse["personalProgress"];
}> {
  return apiClient.put(
    `/clowders/${encodeURIComponent(slug)}/challenges/${encodeURIComponent(challengeId)}/submission`,
    data,
  );
}

export async function generateChallengeCloneDraft(
  slug: string,
  challengeId: string,
): Promise<{ id: string; content: string; expiresAt: string }> {
  return apiClient.post(
    `/clowders/${encodeURIComponent(slug)}/challenges/${encodeURIComponent(challengeId)}/clone-draft`,
    {},
  );
}

export async function toggleChallengeHelpful(
  slug: string,
  challengeId: string,
  submissionId: string,
): Promise<{
  helpful: boolean;
  helpfulCount: number;
  xpAwarded: boolean;
}> {
  return apiClient.post(
    `/clowders/${encodeURIComponent(slug)}/challenges/${encodeURIComponent(challengeId)}/submissions/${encodeURIComponent(submissionId)}/helpful`,
    {},
  );
}

export async function toggleChallengeReaction(
  slug: string,
  challengeId: string,
  submissionId: string,
  type: string,
): Promise<{
  reacted: boolean;
  type: string | null;
  reactions: Array<{ type: string; count: number }>;
}> {
  return apiClient.post(
    `/clowders/${encodeURIComponent(slug)}/challenges/${encodeURIComponent(challengeId)}/submissions/${encodeURIComponent(submissionId)}/reaction`,
    { type },
  );
}
