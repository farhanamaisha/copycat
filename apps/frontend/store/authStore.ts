"use client";

import { create } from "zustand";
import type { User, Clone } from "@/types";
import { logoutUser } from "@/services/api/auth.api";
import { setAccessToken } from "@/services/api/client";

interface AuthState {
  accessToken: string | null;
  user: User | null;
  clone: Clone | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setToken: (token: string) => void;
  setUser: (user: User) => void;
  setClone: (clone: Clone) => void;
  logout: () => Promise<void>;
  setLoading: (value: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  clone: null,
  isAuthenticated: false,
  isLoading: true,

  setToken: (token) => {
    setAccessToken(token);
    set({ accessToken: token, isAuthenticated: true });
  },

  setUser: (user) => set({ user }),
  setClone: (clone) => set({ clone }),
  setLoading: (isLoading) => set({ isLoading }),

  logout: async () => {
    await logoutUser();
    setAccessToken(null);
    set({
      accessToken: null,
      user: null,
      clone: null,
      isAuthenticated: false,
    });
    window.location.assign("/sign-in");
  },
}));
