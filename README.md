# Lattice

Lattice is a local demo for browsing seven-slide research summaries. The four fictional papers cover physics, math, astronomy, and materials science. Their authors, results, and source labels are illustrative.

## Run the demo

Use Node.js 24 LTS. The exact development version is pinned in `.nvmrc`.

```sh
nvm install
npm ci
npm run dev -- --hostname localhost
```

Open [http://localhost:3000](http://localhost:3000). The demo requires zero environment variables, API keys, and cloud accounts. Fonts, icons, and paper content are served locally.

- Search by title, author, or category code and filter by discipline. The feed URL preserves the search and filter.
- Swipe on a slide or use the arrows and dots. With the slide viewport focused, use the Left and Right arrow keys.
- Save papers in this browser and open them again under **Saved**. Clearing browser site data clears bookmarks. If the browser blocks local storage, bookmarks last for the current visit.
- Open a paper title to visit its detail page or copy its share link. Demo paper identifiers start with `demo-`. If the clipboard is unavailable, the app shows a selectable URL. To set a different canonical origin, set the optional `NEXT_PUBLIC_SITE_URL` to an HTTP(S) origin before building.
- Add Lattice to your home screen where your browser offers that action. The manifest includes 192 px and 512 px icons. The demo requires the local server to be running.

The Account page explains demo availability. Live Supabase data and accounts, cross-device bookmarks, arXiv/Gemini ingestion, and scheduled workflows belong to the later milestones in the implementation prompt.

## Verify locally

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

To use an existing Google Chrome installation, run `PLAYWRIGHT_CHROMIUM_CHANNEL=chrome npm run test:e2e`. Playwright starts the local app automatically. To test a running instance, set `PLAYWRIGHT_BASE_URL=http://localhost:3000`.

The unit suite checks fixture structure, equation rendering, literal search, and bookmark parsing. The browser suite exercises the feed, controls, saved view, detail and 404 routes, clipboard, mobile swipes, and automated accessibility checks in desktop and mobile layouts. Mobile input is tested with touch emulation in Chromium.

### Verified results

- Clean `npm ci` with Node.js 24.24.0, followed by passing lint, type checking, and production build.
- Vitest passed all 5 unit tests.
- Playwright passed 11 tests using Chrome at 1440 × 900 and with mobile touch emulation at 390 × 844. The touch test ran in the mobile project and was skipped in the desktop project. The automated accessibility checks reported zero violations in both projects.
- Layout checks at 360, 390, 720, and 1440 px showed all four papers without horizontal page overflow or external asset requests. The web app manifest and both PNG icon dimensions were verified.
