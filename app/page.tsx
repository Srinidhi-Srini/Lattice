import { archiveMode, requestsEnabled } from "@/lib/archive";
import { Feed } from "@/components/Feed";

export const dynamic = "force-dynamic";

export default function Home() {
  return <Feed mode={archiveMode()} allowRequests={requestsEnabled()} />;
}
