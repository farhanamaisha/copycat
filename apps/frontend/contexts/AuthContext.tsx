"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import { getCurrentUser } from "@/services/api/user.api";
import type { User } from "@/types";


interface AuthContextType {
  user: User | null;
  loading: boolean;
  replaceUser: (user: User) => void;
}


const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  replaceUser: () => undefined,
});


export function AuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {

  const [user, setUser] = useState<User | null>(null);

  const [loading, setLoading] = useState(true);


  useEffect(() => {
  async function loadUser() {
    const token = localStorage.getItem("accessToken");

    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const data = await getCurrentUser();
      setUser(data);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      if (
        message.includes("401") ||
        message.toLowerCase().includes("unauthorized")
      ) {
        localStorage.removeItem("accessToken");
        setUser(null);
      } else {
        console.error(error);
      }
    } finally {
      setLoading(false);
    }
  }

  loadUser();

  const handleStorage = () => {
    loadUser();
  };

  window.addEventListener("storage", handleStorage);

  return () => {
    window.removeEventListener("storage", handleStorage);
  };
}, []);


  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        replaceUser: setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );

}


export function useAuth() {

  return useContext(AuthContext);

}