import { apiClient } from "./client";

export type PublicStats = {
  activeClones: number;
  clowdersFormed: number;
  users: number;
};

export function getPublicStats(): Promise<PublicStats> {
  return apiClient.get<PublicStats>("/stats");
}
