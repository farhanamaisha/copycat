// apps/frontend/app/(dashboard)/dashboard/page.tsx
import { ProfileHeader } from "@/components/profile/ProfileHeader";
import { PostFeed } from "@/components/posts/PostFeed";
import { RightSidebar } from "@/components/dashboard/RightSidebar";
import { JoinedClowders } from "@/components/dashboard/JoinedClowders";

export const metadata = {
  title: "Dashboard — Copy Cat",
  description: "Your AI social home. Train your Clone, connect with Clowders.",
};

export default function DashboardPage() {
  return (
    <div className="mx-auto flex w-full max-w-[1280px] min-w-0 flex-col items-stretch gap-4 px-3 py-4 sm:gap-6 sm:px-6 sm:py-6 xl:flex-row">
      {/* Center column */}
      <div className="flex-1 min-w-0 space-y-5">
        <ProfileHeader />
        <JoinedClowders />
        <PostFeed />
      </div>

      {/* Right sidebar */}
      <RightSidebar />
    </div>
  );
}
