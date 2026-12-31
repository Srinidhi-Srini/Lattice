import katex from "katex";
import { describe, expect, it } from "vitest";
import { parseBookmarks } from "../lib/bookmarks";
import { feedUrl, filterPapers, paperById, paperPath, parseField } from "../lib/data";
import { validMath } from "../lib/math";
import { papers } from "../lib/mockData";
import { fields } from "../lib/types";

describe("fictional demo fixtures", () => {
  it("contains exactly one distinct demo paper per field with seven focused slides", () => {
    expect(papers).toHaveLength(4);
    expect(new Set(papers.map((paper) => paper.field))).toEqual(new Set(fields));
    expect(new Set(papers.map((paper) => paper.id)).size).toBe(4);
    expect(papers.some((paper) => paper.source === "demo-abstract")).toBe(true);

    for (const paper of papers) {
      expect(paper.id).toMatch(/^demo-[a-z-]+$/);
      expect(paperById(paper.id)).toBe(paper);
      expect(paperPath(paper.id)).toBe(`/paper/${paper.id}`);
      expect(paper.slides.map((slide) => slide.type)).toEqual(
        ["hook", "context", "idea", "method", expect.stringMatching(/^(theorem|evidence)$/), "result", "takeaway"],
      );
      expect(paper.slides.some((slide) => slide.latex)).toBe(true);

      for (const slide of paper.slides) {
        expect(slide.heading.trim()).not.toBe("");
        expect(slide.body.trim()).not.toBe("");
        expect(slide.heading.trim().split(/\s+/).length).toBeLessThanOrEqual(8);
        expect(slide.body.trim().split(/\s+/).length).toBeLessThanOrEqual(55);
        expect(slide.sourceLabel).toMatch(/^Demo /);
        if (paper.source === "demo-abstract") expect(slide.sourceLabel).toBe("Demo abstract");
        if (slide.latex) {
          expect(validMath(slide.latex)).toBe(true);
          expect(katex.renderToString(slide.latex, { trust: false, throwOnError: true })).toContain("class=\"katex\"");
        }
      }
    }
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

  it("encodes query state without permitting invalid discipline names", () => {
    expect(feedUrl("/", "All", "")).toBe("/");
    expect(feedUrl("/saved", "Physics", "x & y")).toBe("/saved?field=Physics&q=x+%26+y");
    expect(parseField("Physics")).toBe("Physics");
    expect(parseField("unknown")).toBe("All");
  });

  it("recovers from corrupt data and leaves only unique valid demo bookmarks", () => {
    expect(parseBookmarks(null)).toEqual([]);
    expect(parseBookmarks("{break")).toEqual([]);
    expect(parseBookmarks("{}")).toEqual([]);
    expect(parseBookmarks(JSON.stringify([papers[0].id, 42, papers[0].id, "2401.11111", papers[1].id])))
      .toEqual([papers[0].id, papers[1].id]);
  });
});
