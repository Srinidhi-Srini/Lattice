import katex from "katex";
import { describe, expect, it } from "vitest";
import { decodePaperId } from "../lib/arxiv";
import { parseBookmarks } from "../lib/bookmarks";
import { feedUrl, filterPapers, paperById, paperPath, parseField } from "../lib/data";
import { validMath } from "../lib/math";
import { papers } from "../lib/mockData";
import { demoFields } from "../lib/types";
import { isVisualSummary } from "../lib/visualValidation";

describe("fictional visual demo fixtures", () => {
  it("preserves one distinct record per demo discipline and validates every visual storyboard", () => {
    expect(papers).toHaveLength(4);
    expect(new Set(papers.map((paper) => paper.field))).toEqual(new Set(demoFields));
    expect(new Set(papers.map((paper) => paper.id)).size).toBe(4);
    expect(new Set(papers.map((paper) => paper.summary.slides[0].visual.kind))).toEqual(new Set(["schematic", "number-line"]));
    expect(papers.some((paper) => paper.summary.sourceScope === "demo-abstract")).toBe(true);

    for (const paper of papers) {
      expect(paper.id).toMatch(/^demo-[a-z-]+$/);
      expect(paperById(paper.id)).toBe(paper);
      expect(paperPath(paper.id)).toBe(`/paper/${paper.id}`);
      expect(isVisualSummary(paper.summary, paper.id, true)).toBe(true);
      expect(paper.summary.slides[0].art?.demo).toBeTruthy();
      expect(paper.summary.slides.slice(1).every((slide) => !slide.art)).toBe(true);
      const central = paper.summary.centralEvidenceId;
      expect(central).toBeTruthy();
      expect(paper.summary.slides[0].explanation).toBeUndefined();
      const laterSlides = paper.summary.slides.slice(1);
      expect(laterSlides.some((slide) => slide.explanation?.some((block) => block.kind === "equation"))).toBe(true);
      expect(laterSlides.some((slide) => slide.explanation?.every((block) => block.kind === "paragraph"))).toBe(true);

      for (const slide of laterSlides) {
        expect(slide.evidenceIds).toContain(central);
        const explanation = slide.explanation ?? [];
        const paragraphs = explanation.filter((block) => block.kind === "paragraph");
        const equations = explanation.filter((block) => block.kind === "equation");
        const words = paragraphs.map((block) => block.text).join(" ").split(/\s+/).length;
        expect(words).toBeGreaterThanOrEqual(80);
        expect(words).toBeLessThanOrEqual(140);
        for (const block of equations) {
          expect(validMath(block.latex)).toBe(true);
          expect(katex.renderToString(block.latex, { trust: false, throwOnError: true })).toContain("class=\"katex\"");
        }
      }
    }
  });

  it("requires real references for all live storyboards and rejects unknown evidence IDs", () => {
    const summary = structuredClone(papers[0].summary);
    expect(isVisualSummary(summary, summary.paperVersion)).toBe(false);
    expect(isVisualSummary({ ...summary, slides: [{ ...summary.slides[0], evidenceIds: ["unknown"] }, ...summary.slides.slice(1)] }, summary.paperVersion, true)).toBe(false);
  });

  it("rejects unsafe and delimiter-wrapped equations", () => {
    expect(validMath(String.raw`\href{https://example.org}{unsafe}`)).toBe(false);
    expect(validMath("$x$")).toBe(false);
    expect(validMath(" ")).toBe(false);
    expect(validMath("<img>")).toBe(false);
  });
});

describe("feed and local bookmarks", () => {
  it("combines discipline filters with case-insensitive literal title, category, and author search", () => {
    expect(filterPapers(papers, "All", "  QUANT-PH ")).toEqual([papers[0]]);
    expect(filterPapers(papers, "Math", "Quillmere")).toEqual([papers[1]]);
    expect(filterPapers(papers, "Astronomy", "moon")).toEqual([papers[2]]);
    expect(filterPapers(papers, "Physics", "moon")).toEqual([]);
    expect(filterPapers(papers, "All", "%")).toEqual([]);
    expect(filterPapers(papers, "All", "  ")).toEqual(papers);
  });

  it("encodes query state and reversible legacy paper routes", () => {
    expect(feedUrl("/", "All", "")).toBe("/");
    expect(feedUrl("/saved", "Physics", "x & y")).toBe("/saved?field=Physics&q=x+%26+y");
    expect(parseField("Physics")).toBe("Physics");
    expect(parseField("unknown")).toBe("All");
    expect(paperPath("hep-th/9901001")).toBe("/paper/hep-th~9901001");
    expect(decodePaperId("hep-th~9901001")).toBe("hep-th/9901001");
  });

  it("recovers corrupt data and keeps unique demo and live bookmarks", () => {
    expect(parseBookmarks(null)).toEqual([]);
    expect(parseBookmarks("{break")).toEqual([]);
    expect(parseBookmarks("{}")).toEqual([]);
    expect(parseBookmarks(JSON.stringify([papers[0].id, 42, papers[0].id, "2401.11111", "broken", papers[1].id])))
      .toEqual([papers[0].id, "2401.11111", papers[1].id]);
  });
});
