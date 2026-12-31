import type { Metadata } from "next";
import { Feed } from "@/components/Feed";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Saved papers" };

export default function SavedPage() {
  return <Feed saved />;
}
