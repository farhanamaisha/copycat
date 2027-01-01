"use client";

import { useEffect, useState } from "react";
import { getPublicStats, type PublicStats } from "@/services/api/stats.api";

export function usePublicStats() {
  const [stats, setStats] = useState<PublicStats | null>(null);

  useEffect(() => {
    let active = true;

    void getPublicStats()
      .then((result) => {
        if (active) setStats(result);
      })
      .catch((error: unknown) => {
        if (active) console.error("Failed to load public statistics:", error);
      });

    return () => {
      active = false;
    };
  }, []);

  return stats;
}
