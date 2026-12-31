import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { DemoBadge } from "@/components/Feed";
import { Header } from "@/components/Header";
import { PaperCard } from "@/components/PaperCard";
import { feedUrl, paperById, paperPath, parseField } from "@/lib/data";
import { siteOrigin } from "@/lib/site";

type Props = PageProps<"/paper/[id]">;

function safeReturn(value: string | string[] | undefined) {
  if (typeof value !== "string") return "/";
  const separator = value.indexOf("?");
  const path = separator < 0 ? value : value.slice(0, separator);
  if (path !== "/" && path !== "/saved") return "/";

  const query = new URLSearchParams(separator < 0 ? "" : value.slice(separator + 1));
  return feedUrl(path, parseField(query.get("field")), (query.get("q") ?? "").slice(0, 120));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const paper = paperById((await params).id);
  if (!paper) return { title: "Paper unavailable" };

  const request = await headers();
  const host = request.get("host");
  const protocol = request.get("x-forwarded-proto") === "https" ? "https" : "http";
  const origin = siteOrigin(host ? `${protocol}://${host}` : undefined);
  const url = origin ? new URL(paperPath(paper.id), origin).href : undefined;
  const description = `Fictional demo paper. ${paper.slides[0].body}`;

  return {
    title: paper.title,
    description,
    alternates: { canonical: url },
    openGraph: { title: paper.title, description, url, siteName: "Lattice", type: "article" },
  };
}

export default async function PaperPage({ params, searchParams }: Props) {
  const paper = paperById((await params).id);
  if (!paper) notFound();

  const back = safeReturn((await searchParams).from);

  return (
    <>
      <Header feedHref={back.startsWith("/saved") ? "/" : back} />
      <main id="content" className="shell detail-page">
        <div className="detail-toolbar">
          <Link className="back-link" href={back}><ArrowLeft size={17} aria-hidden />
            {back.startsWith("/saved") ? "Back to saved papers" : "Back to feed"}
          </Link>
          <DemoBadge />
        </div>
        <PaperCard paper={paper} detail />
        <p className="demo-note">This paper and its authors are fictional. There is no arXiv record.</p>
      </main>
    </>
  );
}
