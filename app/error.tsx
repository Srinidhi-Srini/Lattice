"use client";

import { CircleAlert } from "lucide-react";
import { Header } from "@/components/Header";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <>
      <Header />
      <main id="content" className="shell standalone">
        <div className="empty-state">
          <CircleAlert size={30} aria-hidden />
          <h1>Couldn’t load this page</h1>
          <p>Try again to return to your papers.</p>
          <button className="primary-button" type="button" onClick={reset}>Retry</button>
        </div>
      </main>
    </>
  );
}
