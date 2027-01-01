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

export function PaperCard({ paper, detail = false, backHref, initialSlide = 0, reason }: {
  paper: Paper; detail?: boolean; backHref?: string; initialSlide?: number; reason?: "For you" | "Trending";
}) {
  const href = paperPath(paper.id);
  const detailHref = backHref && backHref !== "/" ? `${href}?${new URLSearchParams({ from: backHref })}` : href;
  const imageFirst = !detail && !!paper.summary;
  const titleId = `title-${paper.id}`;
  const heading = (
    <div className="paper-heading">
      <div className="paper-tags">
        <FieldBadge field={paper.field} />
        <span className="category-code">{paper.category}</span>
        {reason && <span className="post-reason">{reason}</span>}
      </div>
      {detail ? <h1 id={titleId}>{paper.title}</h1>
        : imageFirst ? <div className="paper-title"><Link href={detailHref}>{paper.title}</Link></div>
        : <h2 id={titleId}><Link href={detailHref}>{paper.title}</Link></h2>}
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
  );

  return (
    <article className={`paper-card${detail ? " paper-detail" : " feed-post"}`} data-field={paper.field} aria-labelledby={titleId}>
      {imageFirst ? <h2 id={titleId} className="sr-only">{paper.title}</h2> : heading}
      {paper.summary
        ? <SlideCarousel key={`${paper.summary.paperVersion}:${paper.summary.formatVersion}:${initialSlide}`}
            summary={paper.summary} title={paper.title} paperId={paper.id} href={href} detail={detail} initialSlide={initialSlide} />
        : <div className="pending-summary">
            <h3>Visual summary pending</h3>
            <p>{isArchivePaper(paper) && paper.abstract}</p>
          </div>}
      {imageFirst && heading}
      <div className="paper-footer">
        <span className="source-scope" data-scope={paper.summary?.sourceScope}>
          <Files size={15} aria-hidden />
          {paper.summary ? scopeLabels[paper.summary.sourceScope] : "Paper indexed"}
        </span>
        <div className="paper-actions">
          {!paper.summary && <BookmarkButton id={paper.id} />}
          {(detail || !paper.summary) && <ShareButton href={href} />}
          {isArchivePaper(paper) && <a className="card-action" href={paper.arxivUrl} target="_blank" rel="noopener noreferrer">arXiv <ExternalLink size={14} aria-hidden /></a>}
        </div>
      </div>
    </article>
  );
}
