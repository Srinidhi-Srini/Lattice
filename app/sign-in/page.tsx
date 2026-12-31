import type { Metadata } from "next";
import Link from "next/link";
import { CircleUserRound } from "lucide-react";
import { Header } from "@/components/Header";
import { archiveMode } from "@/lib/archive";

export const metadata: Metadata = { title: "Accounts" };

export default function AccountPage() {
  const live = archiveMode() === "live";
  return (
    <>
      <Header />
      <main id="content" className="shell standalone">
        <div className="empty-state">
          <CircleUserRound size={32} aria-hidden />
          <h1>{live ? "Bookmarks are stored in this browser" : "Accounts are unavailable in this demo"}</h1>
          <p>{live ? "Use the save button on an archive paper to add it to your local collection." : "You can bookmark any demo paper. Saved papers stay in this browser."}</p>
          <Link className="primary-button" href="/saved">View saved papers</Link>
        </div>
      </main>
    </>
  );
}
