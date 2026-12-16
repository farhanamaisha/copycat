// apps/frontend/services/api/training.api.ts

import { extractApiErrorMessage } from "./client";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

if (!BASE_URL) {
  throw new Error("NEXT_PUBLIC_API_URL is not set.");
}

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("accessToken");
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getToken();

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token
        ? { Authorization: `Bearer ${token}` }
        : {}),
      ...options.headers,
    },
  });

  const text = await response.text();

  let json: T;

  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(
      `Server error ${response.status}: ${text.slice(0, 150)}`,
    );
  }

  if (!response.ok) {
    const message =
      extractApiErrorMessage(json) ??
      `Request failed with status ${response.status}`;

    console.error(
      `Training API request failed (${response.status}): ${message}`,
    );

    throw new Error(message);
  }

  return json;
}

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────

export interface TrainingSession {
  id: string;
  prompt: string;
  userResponse: string;
  aiAnalysis: string;
  traitDeltas: Record<string, number>;
  pointsEarned: number;
  quality: "low" | "medium" | "high" | "excellent";
  createdAt: string;
}

export interface CloneTrait {
  id: string;
  name: string;
  value: number;
  confidence?: number;
}

export interface CloneData {
  id: string;
  userId?: string;

  name: string;

  /**
   * Saved avatar configuration.
   * Stored in the database as a JSON string.
   */
  avatarConfig: string | null;

  avatarUrl?: string | null;

  personalityProgress: number;
  intelligenceScore: number;
  level: number;
  accuracyPercent: number;
  mood: string;
  trainingCount: number;
  confidenceScore: number;
  isReady: boolean;

  lastActive?: string | null;

  traits: CloneTrait[];
}

export interface SubmitTrainingResult {
  session: TrainingSession;
  clone: CloneData;
}

// ─────────────────────────────────────────────────────────────
// Submit training
// ─────────────────────────────────────────────────────────────

export async function submitTraining(
  prompt: string,
  response: string,
): Promise<{
  success: boolean;
  data: SubmitTrainingResult;
}> {
  return request<{
    success: boolean;
    data: SubmitTrainingResult;
  }>("/training/submit", {
    method: "POST",
    body: JSON.stringify({
      prompt,
      response,
    }),
  });
}

// ─────────────────────────────────────────────────────────────
// Get training history
// ─────────────────────────────────────────────────────────────

export async function getTrainingSessions(): Promise<{
  success: boolean;
  data: TrainingSession[];
}> {
  return request<{
    success: boolean;
    data: TrainingSession[];
  }>("/training/sessions");
}

// ─────────────────────────────────────────────────────────────
// Get current user's Clone
// ─────────────────────────────────────────────────────────────

export async function getMyClone(): Promise<{
  success: boolean;
  data: CloneData;
}> {
  return request<{
    success: boolean;
    data: CloneData;
  }>("/training/clone");
}