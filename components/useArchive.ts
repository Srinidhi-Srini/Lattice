"use client";

import { useEffect, useState } from "react";
import type { ArchivePage, Cursor } from "@/lib/archive";

type Result = {
  key: string;
  page: ArchivePage | null;
  error: boolean;
  more: "idle" | "loading" | "error";
};

async function readArchive(path: string, signal: AbortSignal, after?: Cursor): Promise<ArchivePage> {
  const url = new URL(path, window.location.origin);
  if (after) url.searchParams.set("after", `${after.date}|${after.id}`);
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("Archive unavailable");
  return response.json() as Promise<ArchivePage>;
}

const empty: ArchivePage = { papers: [], next: null };

export function useArchive(path: string | null) {
  const [result, setResult] = useState<Result | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = `${path}:${attempt}`;
  const active = result?.key === key ? result : null;

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const page = await readArchive(path, controller.signal);
        if (!controller.signal.aborted) setResult({ key, page, error: false, more: "idle" });
      } catch {
        if (!controller.signal.aborted) setResult({ key, page: null, error: true, more: "idle" });
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [key, path]);

  async function loadMore() {
    if (!path || !active?.page?.next || active.more === "loading") return;
    setResult({ ...active, more: "loading" });
    try {
      const page = await readArchive(path, AbortSignal.timeout(10000), active.page.next);
      setResult((current) => {
        if (current?.key !== key || !current.page) return current;
        const ids = new Set(current.page.papers.map((paper) => paper.id));
        return {
          ...current,
          more: "idle",
          page: { papers: [...current.page.papers, ...page.papers.filter((paper) => !ids.has(paper.id))], next: page.next },
        };
      });
    } catch {
      setResult((current) => current?.key === key ? { ...current, more: "error" } : current);
    }
  }

  return {
    page: active?.page ?? empty,
    loading: !!path && !active,
    error: !!active?.error,
    more: active?.more ?? "idle",
    retry: () => setAttempt((value) => value + 1),
    loadMore,
  };
}
