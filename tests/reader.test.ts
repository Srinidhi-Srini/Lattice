import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import fixture from "../pipeline/fixtures/experiment-summary.json";
import { papers } from "../lib/mockData";
import { accountReturn, mergeDiscovery, type ReaderComment } from "../lib/reader";

describe("reader social features", () => {
  it("interleaves discoveries without duplicate cards and allows only in-app account returns", () => {
    expect(mergeDiscovery(papers, { recommended: [papers[1].id, papers[2].id], trending: [papers[0].id, papers[1].id] })
      .map(({ paper, reason }) => [paper.id, reason]))
      .toEqual([[papers[1].id, "For you"], [papers[0].id, "Trending"], [papers[2].id, "For you"], [papers[3].id, undefined]]);
    expect(accountReturn("/paper/hep-th~9901001?slide=3")).toBe("/paper/hep-th~9901001?slide=3");
    expect(accountReturn("//example.com")).toBe("/");
    expect(accountReturn("/sign-in?next=/")).toBe("/");
  });

  it("keeps likes and preferences private, shares comments with members, and aggregates trending", async () => {
    const db = new PGlite();
    const readers = ["10000000-0000-0000-0000-000000000001", "10000000-0000-0000-0000-000000000002", "10000000-0000-0000-0000-000000000003"];
    const paper = fixture.arxiv_id;
    const asReader = async (id: string) => {
      await db.exec("reset role");
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
      await db.exec("set role authenticated");
    };
    const asGuest = async () => {
      await db.exec("reset role; reset request.jwt.claim.sub; set role anon");
    };
    const discussion = async () => (await db.query<ReaderComment>("select * from public.read_lattice_comments($1)", [paper])).rows;
    const discover = async () => (await db.query("select * from public.lattice_discovery()")).rows;

    try {
      await db.exec(`
        create role anon; create role authenticated; create role service_role bypassrls;
        create schema auth;
        create table auth.users (id uuid primary key);
        create function auth.uid() returns uuid language sql stable
          as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
        grant usage on schema auth to authenticated, anon;
      `);
      await db.exec(await readFile(new URL("../supabase/visual_archive.sql", import.meta.url), "utf8"));
      await db.exec(await readFile(new URL("../supabase/reader_social.sql", import.meta.url), "utf8"));
      for (const id of readers) await db.query("insert into auth.users values ($1)", [id]);
      await db.query(
        "insert into public.lattice_papers values ($1,1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)",
        [paper, fixture.arxiv_version_id, fixture.group_name, fixture.field,
          fixture.primary_category, fixture.categories, fixture.title, fixture.authors,
          fixture.abstract, fixture.published_at, fixture.updated_at],
      );
      await db.query("insert into public.lattice_visual_revisions values ($1,1,3,$2,'fixture',now(),now())", [paper, fixture.summary]);

      await asReader(readers[0]);
      await db.query("insert into public.lattice_reader_profiles values ($1,'Proof reader', array['Physics'])", [readers[0]]);
      expect(await discover()).toEqual([{ recommended: [paper], trending: [] }]);
      await db.query("insert into public.lattice_reader_likes(paper_id) values ($1) on conflict (user_id,paper_id) do nothing", [paper]);
      await db.query("select public.post_lattice_comment($1, 'A technical comment')", [paper]);
      const own = await discussion();
      expect(own).toMatchObject([{ body: "A technical comment", display_name: "Proof reader", mine: true }]);

      await asReader(readers[1]);
      expect((await db.query("select * from public.lattice_reader_profiles")).rows).toEqual([]);
      expect((await db.query("select * from public.lattice_reader_likes")).rows).toEqual([]);
      await expect(db.query("insert into public.lattice_reader_likes(user_id,paper_id) values ($1,$2)", [readers[0], paper]))
        .rejects.toThrow(/permission denied/i);
      const peer = await discussion();
      expect(peer).toEqual([{ ...own[0], mine: false }]);
      await db.query("select public.delete_lattice_comment($1)", [own[0].id]);
      expect(await discussion()).toEqual(peer);
      await db.query("insert into public.lattice_reader_likes(paper_id) values ($1)", [paper]);

      await asGuest();
      expect(await discover()).toEqual([{ recommended: [], trending: [] }]);
      await expect(discussion()).rejects.toThrow(/permission denied/i);
      await expect(db.query("select * from public.lattice_reader_likes")).rejects.toThrow(/permission denied/i);

      await asReader(readers[2]);
      await db.query("select public.post_lattice_comment($1, 'A second reader comment')", [paper]);
      await asGuest();
      expect(await discover()).toEqual([{ recommended: [], trending: [paper] }]);
      await asReader(readers[0]);
      await db.query("select public.delete_lattice_comment($1)", [own[0].id]);
      expect(await discussion()).toMatchObject([{ body: "A second reader comment", mine: false }]);
    } finally {
      await db.close();
    }
  }, 15000);
});
