// apps/frontend/components/dashboard/RightSidebar.tsx
import { CloneStatusCard } from "@/components/clone/CloneStatusCard";
import { SuggestedUsers } from "@/components/dashboard/SuggestedUsers";
import { SuggestedClowders } from "@/components/dashboard/SuggestedClowders";

export function RightSidebar() {
  return (
    <aside className="grid min-w-0 gap-4 md:grid-cols-2 xl:flex xl:w-[300px] xl:shrink-0 xl:flex-col">
      <CloneStatusCard />
      <SuggestedUsers />
      <SuggestedClowders />

      <p className="text-[10px] text-white/20 px-1 leading-relaxed">
        Copy Cat · Privacy · Terms · Help · About
        <br />© 2026 Copy Cat Inc.
      </p>
    </aside>
  );
}
