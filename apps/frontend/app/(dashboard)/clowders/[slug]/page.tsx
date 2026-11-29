import { ClowderDetail } from "@/components/clowders/ClowderDetail";

type ClowderTab = "overview" | "challenges" | "members";

interface ClowderPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
}

export default async function ClowderPage({
  params,
  searchParams,
}: ClowderPageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const requestedTab = Array.isArray(query.tab) ? query.tab[0] : query.tab;
  const initialTab: ClowderTab =
    requestedTab === "overview" || requestedTab === "members"
      ? requestedTab
      : "challenges";

  return <ClowderDetail key={slug} slug={slug} initialTab={initialTab} />;
}
