"use client";

import { useState, useCallback, useEffect } from "react";
import {
  submitTraining,
  getTrainingSessions,
  getMyClone,
  type TrainingSession as ApiTrainingSession,
} from "@/services/api/training.api";
import {
  getCloneMemory,
  deleteMemory as deleteCloneMemory,
} from "@/services/api/clone.api";
import type {
  CloneProfile,
  TrainingSession,
  CloneMemoryItem,
} from "@/types/systems";

function mapTrainingSession(
  session: ApiTrainingSession,
  cloneId: string,
): TrainingSession {
  return {
    ...session,
    cloneId,
    duration: 0,
  };
}

function mapClone(data: Awaited<ReturnType<typeof getMyClone>>["data"]): CloneProfile {
  return {
    id: data.id,
    userId: data.userId ?? "",
    name: data.name,
    avatarUrl: data.avatarUrl ?? null,
    level: data.level,
    personalityProgress: data.personalityProgress,
    intelligenceScore: data.intelligenceScore,
    accuracyPercent: data.accuracyPercent,
    mood: data.mood,
    isOnline: false,
    trainingCount: data.trainingCount,
    totalTrainingMinutes: 0,
    traits: data.traits.map((trait) => ({
      id: trait.id,
      name: trait.name,
      category: "personality",
      value: trait.value,
      confidence: 0,
      lastUpdated: data.lastActive ?? new Date().toISOString(),
      color: "",
      description: "",
    })),
    goals: [],
    memories: [],
    knowledgeTopics: [],
    evolutionHistory: [],
    interests: [],
    communicationStyle: "",
    lastActive: data.lastActive ?? new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };
}

export function useCloneTraining() {
  const [clone, setClone] = useState<CloneProfile | null>(null);
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [isTraining, setIsTraining] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastSession, setLastSession] = useState<TrainingSession | null>(null);

  const refreshData = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const [cloneResult, sessionsResult, memoriesResult] = await Promise.all([
        getMyClone(),
        getTrainingSessions(),
        getCloneMemory(),
      ]);

      const mappedClone = mapClone(cloneResult.data);

      const memories: CloneMemoryItem[] = memoriesResult.memories.map((memory) => ({
        id: memory.id,
        cloneId: mappedClone.id,
        type: memory.type as CloneMemoryItem["type"],
        content: memory.content,
        importance: memory.weight,
        tags: [],
        source: "training",
        createdAt: memory.createdAt,
        lastAccessed: memory.createdAt,
        accessCount: 0,
      }));

      mappedClone.memories = memories;

      setClone(mappedClone);
      setSessions(
        sessionsResult.data.map((session) =>
          mapTrainingSession(session, mappedClone.id),
        ),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load Clone training data.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  const trainClone = useCallback(
    async (prompt: string, response: string): Promise<TrainingSession> => {
      setIsTraining(true);
      setError(null);

      try {
        const result = await submitTraining(prompt, response);

        const updatedClone = mapClone(result.data.clone);
        const session = mapTrainingSession(
          result.data.session,
          updatedClone.id,
        );

        // Refresh saved memories after successful training.
        const memoriesResult = await getCloneMemory();

        updatedClone.memories = memoriesResult.memories.map((memory) => ({
          id: memory.id,
          cloneId: updatedClone.id,
          type: memory.type as CloneMemoryItem["type"],
          content: memory.content,
          importance: memory.weight,
          tags: [],
          source: "training",
          createdAt: memory.createdAt,
          lastAccessed: memory.createdAt,
          accessCount: 0,
        }));

        setClone(updatedClone);
        setSessions((previous) => [session, ...previous]);
        setLastSession(session);

        return session;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Training failed.";

        setError(message);
        throw err;
      } finally {
        setIsTraining(false);
      }
    },
    [],
  );

  const deleteMemory = useCallback(async (id: string) => {
    await deleteCloneMemory(id);

    setClone((previous) =>
      previous
        ? {
            ...previous,
            memories: previous.memories.filter((memory) => memory.id !== id),
          }
        : previous,
    );
  }, []);

  return {
    clone,
    sessions,
    isTraining,
    isLoading,
    error,
    lastSession,
    trainClone,
    deleteMemory,
    refreshData,
  };
}