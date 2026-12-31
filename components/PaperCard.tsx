import { Clock3, Files } from "lucide-react";
import Link from "next/link";
import { paperPath } from "@/lib/data";
import type { DemoPaper } from "@/lib/types";
import { BookmarkButton } from "./BookmarkButton";
import { FieldBadge } from "./CategoryBar";
import { ShareButton } from "./ShareButton";
import { SlideCarousel } from "./SlideCarousel";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
});

export function PaperCard({ paper, detail = false, backHref }: { paper: DemoPaper; detail?: boolean; backHref?: string }) {
  const href = paperPath(paper.id);
  const detailHref = backHref && backHref !== "/" ? `${href}?${new URLSearchParams({ from: backHref })}` : href;

  return (
    <article className={`paper-card${detail ? " paper-detail" : ""}`} data-field={paper.field}
      aria-labelledby={`title-${paper.id}`}>
      <div className="paper-heading">
        <div className="paper-tags">
          <FieldBadge field={paper.field} />
          <span className="category-code">{paper.category}</span>
        </div>
        {detail
          ? <h1 id={`title-${paper.id}`}>{paper.title}</h1>
          : <h2 id={`title-${paper.id}`}><Link href={detailHref}>{paper.title}</Link></h2>}
        <p className="paper-authors">
          {(detail ? paper.authors : paper.authors.slice(0, 2)).join(", ")}
          {!detail && paper.authors.length > 2 ? ", et al." : ""}
        </p>
        <div className="paper-meta">
          <time dateTime={paper.date}>{dateFormatter.format(new Date(paper.date))}</time>
          <span className="meta-divider" />
          <span><Clock3 size={14} aria-hidden />{paper.readMinutes} min read</span>
        </div>
      </div>
      <SlideCarousel slides={paper.slides} title={paper.title} />
      <div className="paper-footer">
        <span className="source-scope" data-scope={paper.source} title="Fictional demo paper without an arXiv record">
          <Files size={15} aria-hidden />
          {paper.source === "demo-abstract" ? "Demo · Abstract only" : "Demo · Full-text example"}
        </span>
        <div className="paper-actions">
          <BookmarkButton id={paper.id} />
          <ShareButton href={href} />
        </div>
      </div>
    </article>
  );
}
