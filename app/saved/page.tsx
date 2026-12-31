import type { Metadata } from "next";
import { archiveMode } from "@/lib/archive";
import { Feed } from "@/components/Feed";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Saved papers" };

export default function SavedPage() {
  return <Feed saved mode={archiveMode()} />;
}
