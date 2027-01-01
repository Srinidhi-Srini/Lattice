import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import fixture from "../pipeline/fixtures/experiment-summary.json";
import { archiveMode, browseArchive, parseArchivePaper, parseCursor } from "../lib/archive";
import { isVisualSummary } from "../lib/visualValidation";

const db = new PGlite();

beforeAll(async () => {
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
  const schema = await readFile(new URL("../supabase/visual_archive.sql", import.meta.url), "utf8");
  // Start with the original behavior, then exercise the same migration existing archives use.
  await db.exec(schema.replace("check (format_version in (1, 2, 3))", "check (format_version = 1)")
    .replace("and r.reviewed_at is not null", "and r.format_version = 1 and r.reviewed_at is not null")
    .replace(", r.format_version desc nulls last", ""));
  await db.exec(await readFile(new URL("../supabase/visual_archive_v3.sql", import.meta.url), "utf8"));
}, 15000);

afterAll(async () => { await db.close(); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

function legacySummary(formatVersion: 1 | 2, paperVersion = fixture.summary.paperVersion) {
  return {
    ...fixture.summary, centralEvidenceId: undefined, paperVersion, formatVersion,
    slides: fixture.summary.slides.map((slide) => ({
      ...slide,
      role: slide.role === "reasoning" ? "method" : slide.role,
      explanation: undefined,
      art: formatVersion === 1 ? undefined : slide.art,
    })),
  };
}

describe("live archive", () => {
  it("validates shared Python JSON evidence and fails closed on fabricated comparisons", () => {
    const original = parseArchivePaper(fixture);
    expect(original.summary?.slides[0].visual.kind).toBe("chart");
    expect(original.summary?.slides[0].art).toEqual({ motif: "measure" });
    for (const format of [1, 2] as const) {
      expect(isVisualSummary(legacySummary(format), fixture.arxiv_version_id)).toBe(true);
    }
    expect(original.summary?.centralEvidenceId).toBe(fixture.summary.centralEvidenceId);
    expect(original.summary?.slides[1].explanation?.some((block) => block.kind === "paragraph")).toBe(true);
    const misplaced = { ...fixture.summary, slides: fixture.summary.slides.map((slide, index) =>
      index === 1 ? { ...slide, art: fixture.summary.slides[0].art } : slide) };
    expect(isVisualSummary(misplaced, fixture.arxiv_version_id)).toBe(false);
    const summary = structuredClone(fixture.summary);
    const changed = summary.evidence.find((entry) => entry.measurement?.label === "Insulated");
    if (!changed?.measurement) throw new Error("Missing chart evidence.");
    changed.measurement.unit = "minutes";
    expect(isVisualSummary(summary, fixture.arxiv_version_id)).toBe(false);
    expect(parseArchivePaper({ ...fixture, summary }).summary).toBeNull();
    expect(() => parseCursor("bogus")).toThrow("Invalid archive cursor");
    expect(parseCursor("2026-07-01T00:00:00+00:00|2607.00001")).toEqual({ date: "2026-07-01T00:00:00+00:00", id: "2607.00001" });
  });

  it("separates public reads from review and keeps the previous reviewed version visible", async () => {
    const insertPaper = async (version: number) => {
      await db.query(
        "insert into public.lattice_papers values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)",
        [fixture.arxiv_id, version, `${fixture.arxiv_id}v${version}`, fixture.group_name, fixture.field,
          fixture.primary_category, fixture.categories, fixture.title, fixture.authors,
          fixture.abstract, fixture.published_at, fixture.updated_at],
      );
    };
    for (const version of [1, 2]) {
      await insertPaper(version);
      await db.query("insert into public.lattice_visual_revisions(arxiv_id,version,format_version,summary,model) values ($1,$2,3,$3,'fixture')",
        [fixture.arxiv_id, version, { ...fixture.summary, paperVersion: `${fixture.arxiv_id}v${version}` }]);
    }
    await db.exec("set role anon");
    expect((await db.query("select * from public.lattice_visual_revisions")).rows).toEqual([]);
    const pending = (await db.query<{ summary: null; arxiv_version_id: string }>("select summary, arxiv_version_id from public.lattice_archive")).rows[0];
    expect(pending).toEqual({ summary: null, arxiv_version_id: "2607.00001v2" });
    await expect(db.exec("update public.lattice_visual_revisions set reviewed_at=now()")).rejects.toThrow(/permission denied/i);

    await db.exec("set role service_role; update public.lattice_visual_revisions set reviewed_at=now() where version=1; set role anon;");
    const approved = (await db.query("select arxiv_version_id from public.browse_lattice_archive('F. Fixture', 'Physics')")).rows;
    expect(approved).toEqual([{ arxiv_version_id: "2607.00001v1" }]);
    expect((await db.query("select * from public.browse_lattice_archive('%')")).rows).toHaveLength(0);
    expect((await db.query("select * from public.browse_lattice_archive('physics.ins-det')")).rows).toHaveLength(1);
    expect((await db.query("select * from public.browse_lattice_archive('', 'All', array['2607.00002'])")).rows).toHaveLength(0);
    expect((await db.query("select * from public.browse_lattice_archive('', 'All', null, '2026-07-01T00:00:00Z', '2607.00001')")).rows).toHaveLength(0);

    await db.exec("set role service_role; update public.lattice_visual_revisions set reviewed_at=now() where version=2; set role authenticated;");
    expect((await db.query("select arxiv_version_id from public.lattice_archive")).rows)
      .toEqual([{ arxiv_version_id: "2607.00001v2" }]);
    await db.exec("reset role");
  }, 15000);

  it("keeps the approved caption-based explainer visible until its technical revision is reviewed", async () => {
    const versionId = `${fixture.arxiv_id}v2`;
    await db.exec("set role service_role");
    await db.query("insert into public.lattice_visual_revisions(arxiv_id,version,format_version,summary,model,reviewed_at) values ($1,2,2,$2,'legacy',now())",
      [fixture.arxiv_id, legacySummary(2, versionId)]);
    await db.exec("update public.lattice_visual_revisions set reviewed_at=null where version=2 and format_version=3; set role anon;");
    const readVersion = async () => (await db.query("select summary->>'formatVersion' as format from public.lattice_archive")).rows;
    expect(await readVersion()).toEqual([{ format: "2" }]);
    await db.exec("set role service_role; update public.lattice_visual_revisions set reviewed_at=now() where version=2 and format_version=3; set role anon;");
    expect(await readVersion()).toEqual([{ format: "3" }]);
    await db.exec("reset role");
  });

  it("passes only public credentials and bounded query parameters to the configured endpoint", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "sb_publishable_test");
    const request = vi.fn().mockResolvedValue(Response.json([fixture]));
    vi.stubGlobal("fetch", request);
    expect(archiveMode()).toBe("live");
    const page = await browseArchive({ field: "Physics", query: "%", ids: [fixture.arxiv_id] });
    expect(page.papers[0].summary?.sourceScope).toBe("html");
    expect(request.mock.calls[0][0].href).toBe("http://127.0.0.1:54321/rest/v1/rpc/browse_lattice_archive");
    expect(request.mock.calls[0][1].headers).toEqual({ apikey: "sb_publishable_test", "Content-Type": "application/json" });
    expect(JSON.parse(request.mock.calls[0][1].body)).toMatchObject({ p_query: "%", p_ids: ["2607.00001"] });
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "sb_secret_test");
    expect(archiveMode()).toBe("invalid");
  });

  it("keeps the request queue private, deduplicates requests, and enforces its admission limit", async () => {
    const request = async (id: string) => (await db.query<{ state: string }>("select * from public.request_lattice_visual($1)", [id])).rows[0].state;
    await db.exec("set role anon");
    await expect(request("2607.00002")).rejects.toThrow(/permission denied/i);
    await db.exec("reset role; grant execute on function public.request_lattice_visual(text) to anon; set role anon;");
    expect(await request("https://example.org/paper")).toBe("invalid");
    expect(await request("2607.00002v1")).toBe("queued");
    expect(await request("2607.00002v1")).toBe("queued");
    await expect(db.query("select * from public.lattice_visual_requests")).rejects.toThrow(/permission denied/i);
    for (let i = 3; i <= 13; i++) expect(await request(`2607.${String(i).padStart(5, "0")}`)).toBe("queued");
    expect(await request("2607.00014")).toBe("rate_limited");
    await expect(db.query("select * from public.claim_lattice_visual_request()")).rejects.toThrow(/permission denied/i);

    await db.exec("set role service_role");
    const first = (await db.query("select * from public.claim_lattice_visual_request()")).rows[0];
    const second = (await db.query("select * from public.claim_lattice_visual_request()")).rows[0];
    expect(first).toEqual({ request_id: "2607.00002v1", ticket: 1 });
    expect(second).toEqual({ request_id: "2607.00003", ticket: 1 });
    await db.exec("update public.lattice_visual_requests set claimed_at=now()-interval '31 minutes' where requested_id='2607.00002v1'");
    expect((await db.query("select * from public.claim_lattice_visual_request()")).rows[0])
      .toEqual({ request_id: "2607.00002v1", ticket: 2 });
    await db.exec("reset role");
  });
});
