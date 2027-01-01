"use client";

import { Bookmark, CircleUserRound, Search, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, type FormEvent } from "react";
import { useBookmarks } from "@/lib/bookmarks";
import { useReader } from "./ReaderProvider";

type Props = {
  query?: string;
  onSearch?: (query: string) => void;
  feedHref?: string;
};

export function Header({ query, onSearch, feedHref = "/" }: Props) {
  const path = usePathname();
  const bookmarks = useBookmarks();
  const { active } = useReader();
  const searchInput = useRef<HTMLInputElement>(null);

  function clearSearch() {
    onSearch?.("");
    searchInput.current?.focus();
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    if (onSearch) event.preventDefault();
  }

  return (
    <header className="site-header">
      <div className="header-inner shell">
        <Link className="wordmark" href={feedHref} aria-label="Lattice home">
          <Image className="wordmark-icon" src="/favicon.png" alt="" width={34} height={34} unoptimized />
          <span>Lattice</span>
        </Link>
        <nav className="site-nav" aria-label="Main navigation">
          <Link href={feedHref} aria-current={path === "/" ? "page" : undefined}>Feed</Link>
          <Link href="/saved" aria-current={path === "/saved" ? "page" : undefined}>
            <Bookmark size={15} aria-hidden />
            Saved <span className="saved-count" aria-label={`${bookmarks?.length ?? 0} saved papers`}>{bookmarks?.length ?? 0}</span>
          </Link>
        </nav>
        <form action="/" className="search" role="search" onSubmit={submitSearch}>
          <Search className="search-icon" size={17} aria-hidden />
          <input
            ref={searchInput}
            aria-label="Search papers"
            name="q"
            placeholder="Search papers, authors, categories…"
            type="search"
            value={query}
            onChange={onSearch ? (event) => onSearch(event.target.value) : undefined}
            maxLength={120}
          />
          {query && <button type="button" className="clear-search" aria-label="Clear search" onClick={clearSearch}><X size={16} aria-hidden /></button>}
        </form>
        <Link className="account-link" href="/sign-in" aria-label="Account options" title="Account options" data-active={active || undefined}>
          <CircleUserRound size={20} strokeWidth={1.65} aria-hidden />
        </Link>
      </div>
    </header>
  );
}
