// apps/frontend/services/api/auth.api.ts

import { apiClient, setAccessToken } from "./client";

export interface ApiMessageResponse {
  message: string;
}

export interface AuthResponse {
  accessToken: string;
  user: {
    id: string;
    username: string;
    email: string;
    displayName: string;
    avatarUrl: string | null;
  };
}

export async function registerUser(data: {
  username: string;
  email: string;
  password: string;
}): Promise<ApiMessageResponse> {
  return apiClient.post<ApiMessageResponse>("/auth/register", data);
}

export async function loginUser(data: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const response = await apiClient.post<AuthResponse>("/auth/login", data);
  setAccessToken(response.accessToken);
  return response;
}

export async function exchangeSupabaseToken(
  accessToken: string,
): Promise<AuthResponse> {
  const response = await apiClient.post<AuthResponse>("/auth/oauth/supabase", {
    accessToken,
  });
  setAccessToken(response.accessToken);
  return response;
}

export async function logoutUser(): Promise<void> {
  await apiClient.post<void>("/auth/logout", {});
  setAccessToken(null);
}

export async function deleteAccount(password: string): Promise<ApiMessageResponse> {
  const response = await apiClient.delete<ApiMessageResponse>("/auth/account", {
    password,
  });
  setAccessToken(null);
  return response;
}

export async function refreshToken(): Promise<{ accessToken: string }> {
  const response = await apiClient.post<{ accessToken: string }>(
    "/auth/refresh",
    {},
  );
  setAccessToken(response.accessToken);
  return response;
}

export async function verifyEmail(
  token: string,
): Promise<ApiMessageResponse> {
  return apiClient.get<ApiMessageResponse>(`/auth/verify-email/${token}`);
}

export async function resendVerification(email: string): Promise<ApiMessageResponse> {
  return apiClient.post<ApiMessageResponse>("/auth/resend-verification", { email });
}

export async function forgotPassword(
  email: string,
): Promise<ApiMessageResponse> {
  return apiClient.post<ApiMessageResponse>("/auth/forgot-password", { email });
}

export async function resetPassword(data: {
  token: string;
  password: string;
}): Promise<ApiMessageResponse> {
  return apiClient.post<ApiMessageResponse>("/auth/reset-password", data);
}