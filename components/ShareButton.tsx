"use client";

import { Check, Link2, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { siteOrigin } from "@/lib/site";

export function ShareButton({ href, kind = "paper" }: { href: string; kind?: "paper" | "slide" }) {
  const [result, setResult] = useState<{ href: string; status: "copied" | "error" }>();
  const status = result?.href === href ? result.status : "ready";
  const [fallbackUrl, setFallbackUrl] = useState("");
  const reset = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (reset.current) clearTimeout(reset.current); }, []);

  async function copy() {
    const origin = siteOrigin(window.location.origin) ?? window.location.origin;
    const url = new URL(href, origin).href;
    if (reset.current) clearTimeout(reset.current);
    try {
      await navigator.clipboard.writeText(url);
      setResult({ href, status: "copied" });
      reset.current = setTimeout(() => setResult(undefined), 1800);
    } catch {
      setFallbackUrl(url);
      setResult({ href, status: "error" });
    }
  }

  return (
    <>
      <button type="button" className="card-action" onClick={copy}
        aria-label={status === "copied" ? "Copied!" : kind === "slide" ? "Share current slide" : "Copy paper link"}>
        {status === "copied" ? <Check size={20} aria-hidden /> : kind === "slide" ? <Send size={20} aria-hidden /> : <Link2 size={16} aria-hidden />}
        <span>{status === "copied" ? "Copied!" : "Share"}</span>
      </button>
      <span role="status" className="sr-only">
        {status === "copied" && (kind === "slide" ? "Slide link copied." : "Paper link copied.")}
        {status === "error" && "Clipboard unavailable. Select and copy the link manually."}
      </span>
      {status === "error" && (
        <input className="share-fallback" aria-label={kind === "slide" ? "Slide link" : "Paper link"} value={fallbackUrl} readOnly
          onFocus={(event) => event.currentTarget.select()} />
      )}
    </>
  );
}
