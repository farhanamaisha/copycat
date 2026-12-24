"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import { getCurrentUser } from "@/services/api/user.api";
import { logoutUser, refreshToken } from "@/services/api/auth.api";
import { setAccessToken } from "@/services/api/client";
import type { User } from "@/types";

interface AuthContextType {
  user: User | null;
  loading: boolean;
  replaceUser: (user: User) => void;
  logout: () => Promise<void>;
  clearSession: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  replaceUser: () => undefined,
  logout: async () => undefined,
  clearSession: () => undefined,
});

export function AuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadUser() {
      localStorage.removeItem("accessToken");
      localStorage.removeItem("copycat-auth");
      document.cookie =
        "accessToken=; path=/; max-age=0; SameSite=Lax";
      document.cookie =
        "access_token=; path=/; max-age=0; SameSite=Lax";

      try {
        await refreshToken();
        const currentUser = await getCurrentUser();
        if (active) setUser(currentUser);
      } catch (error) {
        setAccessToken(null);
        if (active) setUser(null);

        const message =
          error instanceof Error ? error.message.toLowerCase() : "";
        const isUnauthenticated =
          message.includes("401") ||
          message.includes("unauthorized") ||
          message.includes("refresh session is missing or expired");
        if (!isUnauthenticated) {
          console.error("Could not restore the login session:", error);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadUser();

    function handleStorage(event: StorageEvent) {
      if (event.key === "copycat-auth-logout") {
        setAccessToken(null);
        setUser(null);
      }
    }

    window.addEventListener("storage", handleStorage);
    return () => {
      active = false;
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  async function logout() {
    await logoutUser();
    setUser(null);
    localStorage.setItem("copycat-auth-logout", Date.now().toString());
  }

  function clearSession() {
    setAccessToken(null);
    setUser(null);
    try {
      localStorage.setItem("copycat-auth-logout", Date.now().toString());
    } catch (error) {
      console.warn("Could not notify other tabs that the session ended:", error);
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        replaceUser: setUser,
        logout,
        clearSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
