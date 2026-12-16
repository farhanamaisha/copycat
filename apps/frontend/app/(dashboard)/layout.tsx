// apps/frontend/app/(dashboard)/layout.tsx
"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import type { ReactNode } from "react";
import { Sidebar } from "@/components/navigation/Sidebar";
import { Topbar } from "@/components/navigation/Topbar";
import { FloatingCloneWidget } from "@/components/clone/FloatingCloneWidget";
import { apiClient } from "@/services/api/client";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const userId = user?.id;

  useEffect(() => {
    if (!loading && !user) {
      router.push("/sign-in");
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (loading || !userId) return;

    const updatePresence = async () => {
      if (document.visibilityState === "hidden") return;

      try {
        await apiClient.post("/clones/me/presence", {});
      } catch (error) {
        console.error("Failed to update Clone presence:", error);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void updatePresence();
      }
    };

    void updatePresence();
    const intervalId = window.setInterval(() => {
      void updatePresence();
    }, 30_000);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange,
      );
    };
  }, [loading, userId]);

  if (loading || !user) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#080811] text-white">
        Loading...
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-[#080811] text-[#f0f0ff]">
      {/* Ambient mesh background */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="absolute w-[500px] h-[500px] rounded-full blur-[100px] opacity-[0.07] bg-[#4f9fff] -top-40 left-40 animate-[drift_14s_ease-in-out_infinite_alternate]" />
        <div className="absolute w-[400px] h-[400px] rounded-full blur-[100px] opacity-[0.06] bg-[#a78bfa] top-1/2 -right-20 animate-[drift_18s_ease-in-out_infinite_alternate_-5s]" />
        <div className="absolute w-[350px] h-[350px] rounded-full blur-[100px] opacity-[0.05] bg-[#22d3ee] bottom-0 left-1/3 animate-[drift_12s_ease-in-out_infinite_alternate_-9s]" />
      </div>

      {/* Left sidebar */}
      <Sidebar />

      {/* Main area */}
      <div className="relative z-10 ml-0 flex min-h-screen min-w-0 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] lg:ml-64 lg:pb-0">
        <Topbar />
        <main className="min-w-0 flex-1">{children}</main>
      </div>

      {/* Floating Clone */}
      <FloatingCloneWidget />
    </div>
  );
}
