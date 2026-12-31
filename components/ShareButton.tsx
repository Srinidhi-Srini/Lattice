"use client";

import { Check, Link2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { siteOrigin } from "@/lib/site";

export function ShareButton({ href }: { href: string }) {
  const [status, setStatus] = useState<"ready" | "copied" | "error">("ready");
  const [fallbackUrl, setFallbackUrl] = useState("");
  const reset = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (reset.current) clearTimeout(reset.current); }, []);

  async function copy() {
    const origin = siteOrigin(window.location.origin) ?? window.location.origin;
    const url = new URL(href, origin).href;
    if (reset.current) clearTimeout(reset.current);
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
      reset.current = setTimeout(() => setStatus("ready"), 1800);
    } catch {
      setFallbackUrl(url);
      setStatus("error");
    }
  }

  return (
    <>
      <button type="button" className="card-action" onClick={copy}
        aria-label={status === "copied" ? "Copied!" : "Copy paper link"}>
        {status === "copied" ? <Check size={16} aria-hidden /> : <Link2 size={16} aria-hidden />}
        <span>{status === "copied" ? "Copied!" : "Share"}</span>
      </button>
      <span role="status" className="sr-only">
        {status === "copied" && "Paper link copied."}
        {status === "error" && "Clipboard unavailable. Copy the link from the paper link field."}
      </span>
      {status === "error" && (
        <input className="share-fallback" aria-label="Paper link" value={fallbackUrl} readOnly
          onFocus={(event) => event.currentTarget.select()} />
      )}
    </>
  );
}
