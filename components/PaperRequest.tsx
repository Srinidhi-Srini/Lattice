"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { PaperRequestResult, RequestState } from "@/lib/archive";
import { isArxivRequestId } from "@/lib/arxiv";
import { paperPath } from "@/lib/data";

const messages: Record<RequestState, string> = {
  queued: "Paper queued for processing.",
  processing: "The ingestion worker is processing this paper.",
  review: "The paper is indexed. Its visual summary is awaiting review.",
  ready: "The visual summary is ready.",
  unavailable: "A visual summary is unavailable for this request.",
  retry: "The request failed. You can try again after the cooldown.",
  rate_limited: "The request queue is full. Try again later.",
  invalid: "Enter a valid arXiv ID.",
};

export function PaperRequest() {
  const [working, setWorking] = useState(false);
  const [result, setResult] = useState<PaperRequestResult | null>(null);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = String(new FormData(event.currentTarget).get("id") ?? "").trim();
    setError("");
    setResult(null);
    if (!isArxivRequestId(id)) {
      setError("Enter an arXiv ID such as 2412.12345.");
      return;
    }
    setWorking(true);
    try {
      const response = await fetch("/api/archive/request", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }),
      });
      if (!response.ok && response.status !== 429) throw new Error("Paper requests are unavailable.");
      setResult(await response.json() as PaperRequestResult);
    } catch {
      setError("Paper requests are unavailable. Try again later.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <details className="paper-request">
      <summary>Request a paper</summary>
      <form onSubmit={submit}>
        <label htmlFor="request-arxiv-id">arXiv ID</label>
        <input id="request-arxiv-id" name="id" placeholder="2412.12345" required maxLength={55} />
        <button type="submit" className="primary-button" disabled={working}>{working ? "Checking…" : "Request"}</button>
      </form>
      <p role="status">
        {error || (result && messages[result.state])}
        {result?.paperId && <Link href={paperPath(result.paperId)}>Open paper</Link>}
      </p>
    </details>
  );
}
