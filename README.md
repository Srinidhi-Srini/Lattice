# Lattice

Lattice turns papers into visual explainers. An illustrated magazine-style cover leads with the result, then textbook-style diagrams show the method, evidence, and limits. Each panel has source evidence, and detail pages let readers enlarge and zoom graphics.

## Run the demo

Use Node.js 24 LTS. The exact development version is pinned in `.nvmrc`.

```sh
nvm install
npm ci
npm run dev -- --hostname localhost
```

Open [http://localhost:3000](http://localhost:3000). The four example papers and authors are fictional. The demo serves its own graphics, fonts, and icons and needs zero environment variables or API keys.

Search by title, author, or category and filter by discipline. Swipe through slides, use the controls, or press Left and Right with the slide viewport focused. **View source** opens the cited evidence. Select a paper title for the detail page and zoom controls. **Save** stores a bookmark in this browser. Existing demo paper IDs and bookmark storage carry over from the text demo.

See the [figure protocol](docs/figure-protocol.md) for the approved artwork and diagram style and the [visual summary implementation plan](Lattice_Visual_Summaries_Plan.md) for the original rollout.

## Run the evidence pipeline offline

Use Python 3.13 locally.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r pipeline/requirements-test.txt
python pipeline/ingest.py --offline-fixture
python pipeline/ingest.py --offline-fixture --dry-run
python -m pytest pipeline/tests
```

The offline run emits validated records for an experimental table, a proof, a PDF simulation, and an abstract. The dry run emits one record. Both use synthetic inputs and local deterministic storyboards.

## Configure the live archive

1. In a new owner-managed Supabase project, apply [the archive schema](supabase/visual_archive.sql). For an existing Lattice archive, apply [the figure format migration](supabase/visual_archive_v2.sql) instead. The public role can browse indexed papers and reviewed summaries. The ingestion worker can stage drafts using a service-role or secret key.
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`. Use the Supabase publishable or legacy anon key. Set `NEXT_PUBLIC_SITE_URL` to the production origin when hosting Lattice. Rebuild after changing public environment variables.
3. Give the pipeline `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, and `ARXIV_USER_AGENT` through the shell or a local `.env`. The user agent must contain a real contact email. `GEMINI_MODEL` can override `gemini-2.5-flash`. Set the optional `GEMINI_ART_MODEL` to an image-capable Gemini model to commission a cover illustration when staging a new draft. The built-in editorial motif is available with the image setting blank. Keep the service-role and Gemini credentials in the ingestion environment. [.env.example](.env.example)
4. Try a real dry run with a paper you want to review. The command reads arXiv and calls Gemini with your credentials during this step. It emits one validated record and makes zero archive writes.

   ```sh
   python pipeline/ingest.py --paper 2412.12345 --dry-run
   ```

5. Stage a draft, inspect its evidence against the cited version of the paper, and approve that exact version. Use the paper ID returned by your run in these commands.

   ```sh
   python pipeline/ingest.py --paper 2412.12345
   python pipeline/ingest.py --review 2412.12345v1
   python pipeline/ingest.py --approve 2412.12345v1
   ```

The archive publishes reviewed visuals only. Restaging a paper with an older figure format creates a new draft while the approved summary stays visible. An indexed paper with a pending summary still links to arXiv. The previous reviewed revision stays visible while a newer one awaits review. Browsing supports literal archive-wide search, category filters and keyset pagination. Bookmarks are browser-local in both modes.

### Subject coverage and scheduled staging

The [taxonomy snapshot](pipeline/taxonomy.json) covers all eight arXiv subject groups. Specific-ID requests support modern IDs, versioned IDs, and legacy IDs. Daily discovery uses bounded recent results per group, preserves all cross-lists, and gives each requested group a chance before processing its next candidate. The arXiv client spaces requests by at least 3.5 seconds and applies the same limiter to redirects. [arXiv API manual](https://info.arxiv.org/help/api/user-manual.html) · [arXiv taxonomy](https://arxiv.org/category_taxonomy)

```sh
python pipeline/ingest.py --group math --group physics --per-group 2 --max-summaries 4
```

The [GitHub Actions workflow](.github/workflows/visual-ingest.yml) can stage new drafts at 06:00 UTC. Set the Supabase and Gemini repository secrets from the workflow and the `ARXIV_USER_AGENT` contact variable. Set `LATTICE_ENABLE_INGEST=1` in repository variables after reviewing local dry runs. Configure `GEMINI_MODEL` and the optional `GEMINI_ART_MODEL` there if needed. Publication still requires explicit approval for each version.

### Optional public paper requests

The owner can open the paper-request form after a queue worker and the review process are in place. Enable the database function for public callers, set `LATTICE_ENABLE_REQUESTS=1` in the Next.js server environment, and run the worker manually or enable the matching GitHub Actions variable.

```sql
grant execute on function public.request_lattice_visual(text) to anon, authenticated;
```

```sh
python pipeline/ingest.py --process-queue --max-summaries 4
```

The database deduplicates repeat requests and admits at most 12 new requests per rolling hour with at most 48 pending or processing at once. A worker claims each job with a lease. It checks for a cached revision before generating and applies the same review requirement as daily staging. API callers receive queue status and can open the paper once it is indexed.

### Evidence and figure handling

HTML sections and source tables, PDF page text, and abstracts have version-specific links. Numeric comparisons require the same metric, unit and conditions, with table-provided baselines, sample sizes, and uncertainty retained when available. The pipeline draws charts from vetted table cells and uses qualitative visuals when data are sparse. It can carry supported equations directly from identified HTML math. Source figure captions ground qualitative redraws. Numerical redraws use comparable reported values. Earlier approved summaries can still show their attributed source images. Check the illustration and diagram against the cited evidence before approving a draft. [arXiv licensing guide](https://info.arxiv.org/help/license/index.html)

## Verify locally

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Playwright starts the demo server automatically. To reuse Google Chrome, set `PLAYWRIGHT_CHROMIUM_CHANNEL=chrome`. To use a server already running, set `PLAYWRIGHT_BASE_URL=http://localhost:3000`. The database tests run the migration in local PostgreSQL via PGlite and exercise review visibility, permissions, literal search, and the queue. These tests use synthetic rows and public API fixtures.

### Verified results

- Lint, type checking, and the Next.js production build passed. Vitest passed 11 tests, including the format migration and review visibility. Pytest passed 15 tests, and the offline CLI produced the expected new-format draft.
- Playwright passed 15 desktop and mobile Chrome tests. The touch test ran in the mobile project and was skipped on desktop. Both browser projects passed automated accessibility checks. The figures test checks the cover image, five transit markers before and after the shift, and aligned uncertainty bars.
- The optional Gemini artwork adapter was tested with a local fixture. Hosted Supabase, live arXiv downloads, and Gemini calls still need owner configuration and real-paper review.
