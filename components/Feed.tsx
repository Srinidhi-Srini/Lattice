"use client";

import { Bookmark, Database, FlaskConical, Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";
import type { ArchiveMode } from "@/lib/archive";
import { isArxivId } from "@/lib/arxiv";
import { useBookmarks } from "@/lib/bookmarks";
import { feedUrl, filterPapers, parseField, paperById } from "@/lib/data";
import { papers } from "@/lib/mockData";
import type { DemoPaper, Filter, Paper } from "@/lib/types";
import { CategoryBar } from "./CategoryBar";
import { Header } from "./Header";
import { PaperCard } from "./PaperCard";
import { PaperRequest } from "./PaperRequest";
import { useArchive } from "./useArchive";

const filterEvent = "lattice:filters";

function subscribeFilters(changed: () => void) {
  window.addEventListener("popstate", changed);
  window.addEventListener(filterEvent, changed);
  return () => {
    window.removeEventListener("popstate", changed);
    window.removeEventListener(filterEvent, changed);
  };
}

function readFilters() {
  return window.location.search.slice(1);
}

export function DemoBadge() {
  return <span className="demo-badge"><FlaskConical size={14} aria-hidden />Demo data</span>;
}

export function LiveBadge() {
  return <span className="demo-badge"><Database size={14} aria-hidden />Live archive</span>;
}

export function Feed({ saved = false, mode, allowRequests = false }: { saved?: boolean; mode: ArchiveMode; allowRequests?: boolean }) {
  const initialParams = useSearchParams();
  const search = useSyncExternalStore(subscribeFilters, readFilters, () => initialParams.toString());
  const params = new URLSearchParams(search);
  const bookmarks = useBookmarks();
  const field = parseField(params.get("field"));
  const query = (params.get("q") ?? "").slice(0, 120);
  const path = saved ? "/saved" : "/";
  const archive = saved
    ? (bookmarks ?? []).map(paperById).filter((paper): paper is DemoPaper => paper !== undefined)
    : papers;
  const live = mode === "live";
  const liveIds = (bookmarks ?? []).filter(isArxivId).slice(0, 100);
  const liveParams = new URLSearchParams({ field, q: query });
  if (saved) liveParams.set("ids", liveIds.join(","));
  const liveData = useArchive(live && (!saved || liveIds.length) ? `/api/archive?${liveParams}` : null);
  const demoMatches = !live || saved ? filterPapers(archive, field, query) : [];
  const visible: readonly Paper[] = [...liveData.page.papers, ...demoMatches];
  const loading = (saved && bookmarks === null) || liveData.loading;
  const activeFilter = field !== "All" || !!query.trim();

  function update(nextField: Filter, nextQuery: string) {
    window.history.replaceState(null, "", feedUrl(path, nextField, nextQuery));
    window.dispatchEvent(new Event(filterEvent));
  }

  return (
    <>
      <Header query={query} onSearch={(nextQuery) => update(field, nextQuery)} />
      <main id="content" className="shell feed">
        <div className="feed-intro">
          <div>
            <h1>{saved ? "Saved papers" : "Research feed"}</h1>
            <p>{saved ? "Your bookmarks are stored in this browser." : "See what each paper found, how it got there, and where the evidence stops."}</p>
          </div>
          {live ? <LiveBadge /> : <DemoBadge />}
        </div>
        {mode === "invalid" && <p className="feed-loading" role="status">Live archive settings are incomplete. Showing demo papers.</p>}
        {allowRequests && !saved && <PaperRequest />}
        <div className="feed-toolbar">
          <CategoryBar current={field} onChange={(nextField) => update(nextField, query)} live={live} />
          <span className="result-count" aria-live="polite">{loading ? "Loading…" : liveData.error ? "Archive unavailable" : `${visible.length} ${visible.length === 1 ? "paper" : "papers"}${liveData.page.next ? " loaded" : ""}`}</span>
        </div>
        {loading && <p role="status" className="feed-loading">{saved ? "Loading your bookmarks…" : "Loading papers…"}</p>}
        {liveData.error && <div className="empty-state"><h2>Couldn’t load the live archive</h2>
          <button type="button" className="primary-button" onClick={liveData.retry}>Retry</button></div>}
        {visible.length > 0 ? (
          <div className="paper-grid">
            {visible.map((paper) => <PaperCard key={paper.id} paper={paper} backHref={feedUrl(path, field, query)} />)}
          </div>
        ) : !loading && !liveData.error ? (
          <div className="empty-state">
            {activeFilter ? <Search size={27} aria-hidden /> : <Bookmark size={27} aria-hidden />}
            <h2>{activeFilter ? "No matching papers" : saved ? "No saved papers yet" : "The live archive is empty"}</h2>
            <p>{activeFilter ? "Try a different title, author, category, or discipline." : saved ? "Save a paper from the feed to read it again here." : "New papers will appear here after ingestion."}</p>
            {activeFilter
              ? <button type="button" className="primary-button" onClick={() => update("All", "")}>Clear filters</button>
              : saved && <Link className="primary-button" href="/">Explore papers</Link>}
          </div>
        ) : null}
        {liveData.page.next && <button type="button" className="primary-button" onClick={liveData.loadMore} disabled={liveData.more === "loading"}>
          {liveData.more === "loading" ? "Loading…" : liveData.more === "error" ? "Retry loading more" : "Load more"}
        </button>}
      </main>
    </>
  );
}
