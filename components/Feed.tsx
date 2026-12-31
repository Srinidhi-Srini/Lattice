"use client";

import { Bookmark, FlaskConical, Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";
import { useBookmarks } from "@/lib/bookmarks";
import { feedUrl, filterPapers, parseField, paperById } from "@/lib/data";
import { papers } from "@/lib/mockData";
import type { DemoPaper, Filter } from "@/lib/types";
import { CategoryBar } from "./CategoryBar";
import { Header } from "./Header";
import { PaperCard } from "./PaperCard";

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

export function Feed({ saved = false }: { saved?: boolean }) {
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
  const visible = filterPapers(archive, field, query);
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
            <p>{saved ? "Your bookmarks are stored in this browser." : "Explore research ideas in seven slides. Each paper is a fictional example."}</p>
          </div>
          <DemoBadge />
        </div>
        <div className="feed-toolbar">
          <CategoryBar current={field} onChange={(nextField) => update(nextField, query)} />
          <span className="result-count" aria-live="polite">{saved && bookmarks === null ? "Loading…" : `${visible.length} ${visible.length === 1 ? "paper" : "papers"}`}</span>
        </div>
        {saved && bookmarks === null ? (
          <p role="status" className="feed-loading">Loading your bookmarks…</p>
        ) : visible.length ? (
          <div className="paper-grid">
            {visible.map((paper) => <PaperCard key={paper.id} paper={paper} backHref={feedUrl(path, field, query)} />)}
          </div>
        ) : (
          <div className="empty-state">
            {activeFilter ? <Search size={27} aria-hidden /> : <Bookmark size={27} aria-hidden />}
            <h2>{activeFilter ? "No matching papers" : "No saved papers yet"}</h2>
            <p>{activeFilter ? "Try a different title, author, category, or discipline." : "Save a paper from the feed to read it again here."}</p>
            {activeFilter
              ? <button type="button" className="primary-button" onClick={() => update("All", "")}>Clear filters</button>
              : <Link className="primary-button" href="/">Explore papers</Link>}
          </div>
        )}
      </main>
    </>
  );
}
