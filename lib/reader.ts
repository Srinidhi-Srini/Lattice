import { isArxivId, decodePaperId } from "./arxiv";
import { fields, type Field, type Paper } from "./types";

export type ReaderProfile = { name: string; interests: Field[] };
export type ReaderComment = { id: string; body: string; display_name: string; created_at: string; mine: boolean };
export type Discovery = { recommended: string[]; trending: string[] };

export const emptyProfile: ReaderProfile = { name: "", interests: [] };
export const emptyDiscovery: Discovery = { recommended: [], trending: [] };
export const commentPageSize = 30;

export function readerInterests(value: unknown): Field[] {
  return Array.isArray(value) ? fields.filter((field) => value.includes(field)) : [];
}

export function accountReturn(value?: string) {
  if (!value || value.length > 230 || !value.startsWith("/") || value.startsWith("//")) return "/";
  try {
    const origin = "https://lattice.invalid";
    const url = new URL(value, origin);
    if (url.origin !== origin) return "/";
    const [, segment] = url.pathname.split("/paper/");
    if (url.pathname === "/" || url.pathname === "/saved"
      || (url.pathname.startsWith("/paper/") && segment && /^[\w.~-]+$/.test(segment)
        && (segment.startsWith("demo-") || isArxivId(decodePaperId(segment))))) {
      return url.pathname + url.search;
    }
  } catch {
    return "/";
  }
  return "/";
}

export function accountHref(next?: string) {
  return next && next !== "/" ? `/sign-in?${new URLSearchParams({ next: accountReturn(next) })}` : "/sign-in";
}

export function mergeDiscovery(collection: readonly Paper[], discovery: Discovery) {
  const candidates = new Map(collection.map((paper) => [paper.id, paper]));
  const seen = new Set<string>();
  const featured: { paper: Paper; reason: "For you" | "Trending" }[] = [];
  for (let index = 0; index < Math.max(discovery.recommended.length, discovery.trending.length); index++) {
    const options = [
      { id: discovery.recommended[index], reason: "For you" },
      { id: discovery.trending[index], reason: "Trending" },
    ] as const;
    for (const { id, reason } of options) {
      const paper = candidates.get(id);
      if (!paper?.summary || seen.has(id)) continue;
      seen.add(id);
      featured.push({ paper, reason });
    }
  }
  return [...featured, ...collection.filter((paper) => !seen.has(paper.id)).map((paper) => ({ paper, reason: undefined }))];
}
