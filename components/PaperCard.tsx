import { Clock3, ExternalLink, Files } from "lucide-react";
import Link from "next/link";
import { paperPath } from "@/lib/data";
import { isArchivePaper, type Paper } from "@/lib/types";
import { BookmarkButton } from "./BookmarkButton";
import { FieldBadge } from "./CategoryBar";
import { ShareButton } from "./ShareButton";
import { SlideCarousel } from "./SlideCarousel";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
});

const scopeLabels = {
  "demo-full-text": "Demo · Full-text example",
  "demo-abstract": "Demo · Abstract only",
  html: "Full text · HTML",
  pdf: "Full text · PDF",
  abstract: "Abstract only",
};

export function PaperCard({ paper, detail = false, backHref }: { paper: Paper; detail?: boolean; backHref?: string }) {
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
      {paper.summary
        ? <SlideCarousel summary={paper.summary} title={paper.title} detail={detail} />
        : <div className="pending-summary">
            <h3>Visual summary pending</h3>
            <p>{isArchivePaper(paper) && paper.abstract}</p>
          </div>}

      <div className="paper-footer">
        <span className="source-scope" data-scope={paper.summary?.sourceScope}>
          <Files size={15} aria-hidden />
          {paper.summary ? scopeLabels[paper.summary.sourceScope] : "Paper indexed"}
        </span>
        <div className="paper-actions">
          <BookmarkButton id={paper.id} />
          <ShareButton href={href} />
          {isArchivePaper(paper) && <a className="card-action" href={paper.arxivUrl} target="_blank" rel="noopener noreferrer">arXiv <ExternalLink size={14} aria-hidden /></a>}
        </div>
      </div>
    </article>
  );
}
