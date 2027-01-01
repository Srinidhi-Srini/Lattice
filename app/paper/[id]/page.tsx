import { cache } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { archiveMode, browseArchive } from "@/lib/archive";
import { decodePaperId, isArxivId } from "@/lib/arxiv";
import { isArchivePaper } from "@/lib/types";
import { DemoBadge, LiveBadge } from "@/components/Feed";
import { Header } from "@/components/Header";
import { PaperCard } from "@/components/PaperCard";
import { feedUrl, paperById, paperPath, parseField } from "@/lib/data";
import { siteOrigin } from "@/lib/site";

type Props = PageProps<"/paper/[id]">;

const lookupPaper = cache(async (segment: string) => {
  const id = decodePaperId(segment);
  const demo = paperById(id);
  if (demo || !isArxivId(id) || archiveMode() !== "live") return demo;
  return (await browseArchive({ ids: [id] })).papers[0];
});

function safeReturn(value: string | string[] | undefined) {
  if (typeof value !== "string") return "/";
  const separator = value.indexOf("?");
  const path = separator < 0 ? value : value.slice(0, separator);
  if (path !== "/" && path !== "/saved") return "/";

  const query = new URLSearchParams(separator < 0 ? "" : value.slice(separator + 1));
  return feedUrl(path, parseField(query.get("field")), (query.get("q") ?? "").slice(0, 120));
}

function sharedSlideIndex(value: string | string[] | undefined, count: number) {
  if (typeof value !== "string" || !/^[1-7]$/.test(value)) return undefined;
  const index = Number(value) - 1;
  return index < count ? index : undefined;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const paper = await lookupPaper((await params).id);
  if (!paper) return { title: "Paper unavailable" };

  const request = await headers();
  const host = request.get("host");
  const protocol = request.get("x-forwarded-proto") === "https" ? "https" : "http";
  const origin = siteOrigin(host ? `${protocol}://${host}` : undefined);
  const url = origin ? new URL(paperPath(paper.id), origin).href : undefined;
  const index = sharedSlideIndex((await searchParams).slide, paper.summary?.slides.length ?? 0);
  const selected = index === undefined ? undefined : paper.summary?.slides[index];
  const description = isArchivePaper(paper)
    ? paper.summary?.slides[0].caption ?? paper.abstract.slice(0, 250)
    : `Fictional demo paper. ${paper.summary.slides[0].caption}`;

  return {
    title: paper.title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: selected?.heading ?? paper.title, description: selected?.caption ?? description,
      url: url && index !== undefined ? `${url}?slide=${index + 1}` : url, siteName: "Lattice", type: "article",
    },
  };
}

export default async function PaperPage({ params, searchParams }: Props) {
  const paper = await lookupPaper((await params).id);
  if (!paper) notFound();

  const query = await searchParams;
  const back = safeReturn(query.from);
  const initialSlide = sharedSlideIndex(query.slide, paper.summary?.slides.length ?? 0);

  return (
    <>
      <Header feedHref={back.startsWith("/saved") ? "/" : back} />
      <main id="content" className="shell detail-page">
        <div className="detail-toolbar">
          <Link className="back-link" href={back}><ArrowLeft size={17} aria-hidden />
            {back.startsWith("/saved") ? "Back to saved papers" : "Back to feed"}
          </Link>
          {isArchivePaper(paper) ? <LiveBadge /> : <DemoBadge />}
        </div>
        <PaperCard paper={paper} detail initialSlide={initialSlide} />
        {!isArchivePaper(paper) && <p className="demo-note">This paper and its authors are fictional. There is no arXiv record.</p>}
      </main>
    </>
  );
}
