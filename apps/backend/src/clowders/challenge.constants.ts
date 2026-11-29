export const CHALLENGE_CATEGORIES = [
  'CREATIVE',
  'BRAIN_TEASER',
  'OPINION',
  'HELPING',
  'TRIVIA',
  'CLONE_CHALLENGE',
] as const;

export const CHALLENGE_REWARDS = {
  completion: 20,
  helpfulVoteReceived: 8,
  communityWinner: 15,
  pollParticipation: 3,
} as const;

export const DAILY_HELPFUL_REWARD_LIMIT = 5;
export const MAX_CHALLENGE_ANSWER_LENGTH = 2000;
export const CHALLENGE_HISTORY_LIMIT = 30;

export const CLOWDER_RANKS = [
  { name: 'New Paw', minimumXp: 0 },
  { name: 'Curious Cat', minimumXp: 100 },
  { name: 'Active Cat', minimumXp: 300 },
  { name: 'Helpful Cat', minimumXp: 700 },
  { name: 'Clowder Guardian', minimumXp: 1500 },
  { name: 'Legendary Cat', minimumXp: 3000 },
] as const;

export function getRankProgress(totalXp: number) {
  const xp = Math.max(0, totalXp);
  let rankIndex = 0;

  for (let index = 1; index < CLOWDER_RANKS.length; index += 1) {
    if (xp < CLOWDER_RANKS[index].minimumXp) break;
    rankIndex = index;
  }

  const rank = CLOWDER_RANKS[rankIndex];
  const nextRank = CLOWDER_RANKS[rankIndex + 1] ?? null;
  const progressXp = xp - rank.minimumXp;
  const rankSpan = nextRank
    ? nextRank.minimumXp - rank.minimumXp
    : 0;

  return {
    rank: rank.name,
    totalXp: xp,
    nextRank: nextRank?.name ?? null,
    nextRankXp: nextRank?.minimumXp ?? null,
    xpToNextRank: nextRank ? Math.max(0, nextRank.minimumXp - xp) : 0,
    progressPercent: nextRank
      ? Math.min(100, Math.floor((progressXp / rankSpan) * 100))
      : 100,
  };
}
