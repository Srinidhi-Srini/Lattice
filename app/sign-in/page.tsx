import type { Metadata } from "next";
import Link from "next/link";
import { CircleUserRound } from "lucide-react";
import { Header } from "@/components/Header";

export const metadata: Metadata = { title: "Accounts" };

export default function AccountPage() {
  return (
    <>
      <Header />
      <main id="content" className="shell standalone">
        <div className="empty-state">
          <CircleUserRound size={32} aria-hidden />
          <h1>Accounts are unavailable in this demo</h1>
          <p>You can bookmark any demo paper. Saved papers stay in this browser.</p>
          <Link className="primary-button" href="/saved">View saved papers</Link>
        </div>
      </main>
    </>
  );
}
