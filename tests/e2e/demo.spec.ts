import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const mathTitle = "Sumset growth for separated arithmetic blocks";
const physicsTitle = "Noise-stabilized edge modes in a driven quantum chain";
const mathId = "demo-sparse-sumsets";
const physicsId = "demo-quantum-edge-modes";

test("finds and filters the complete demo collection", async ({ page }) => {
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.goto("/");
  await expect(page.getByText("Demo data")).toBeVisible();
  const grid = page.locator(".paper-grid");
  await expect(grid.getByRole("article")).toHaveCount(4);

  const search = page.getByRole("searchbox", { name: "Search papers" });
  await search.pressSequentially("QUILLMERE");
  await expect(search).toHaveValue("QUILLMERE");
  await expect(grid.getByRole("article")).toHaveCount(1);
  await expect(grid.getByRole("heading", { name: mathTitle })).toBeVisible();
  await page.getByRole("button", { name: "Physics" }).click();
  await expect(page.getByRole("heading", { name: "No matching papers" })).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(grid.getByRole("article")).toHaveCount(4);
  await search.fill("astro-ph.EP");
  await expect(grid.getByRole("article")).toHaveCount(1);
  await expect(grid.getByText("Demo · Abstract only")).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(search).toBeFocused();
  await expect(grid.getByRole("article")).toHaveCount(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => window.innerWidth),
  );
  expect(errors).toEqual([]);
});

test("operates independent carousels with dots, arrows, and keyboard", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const first = page.getByRole("article", { name: physicsTitle });
  const math = page.getByRole("article", { name: mathTitle });

  await expect(first.getByRole("button", { name: "Previous slide" })).toBeDisabled();
  await first.getByRole("button", { name: "Next slide" }).click();
  await expect(first.getByText("Slide 2 / 4")).toBeVisible();
  await expect(math.getByText("Slide 1 / 4")).toBeVisible();

  await math.getByRole("button", { name: "Go to slide 3" }).click();
  await expect(math.locator(".slide[aria-hidden=false] .katex")).toBeVisible();
  await expect(math.getByRole("heading", { name: "An exact count" })).toBeVisible();
  const carousel = math.getByRole("group", { name: "Slide viewport" });
  await carousel.focus();
  await page.keyboard.press("ArrowRight");
  await expect(math.getByRole("button", { name: "Next slide" })).toBeDisabled();
  await expect(carousel).toBeFocused();

  const search = page.getByRole("searchbox");
  await search.focus();
  await search.press("ArrowLeft");
  await expect(math.getByText("Slide 4 / 4")).toBeVisible();
});

test("preserves bookmarks and filter state across routes and reloads", async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("lattice-bookmarks:v1")) localStorage.setItem("lattice-bookmarks:v1", "bad json");
  });
  await page.goto("/?field=Math");
  await expect(page.getByRole("article")).toHaveCount(1);
  const card = page.getByRole("article", { name: mathTitle });
  await card.getByRole("button", { name: "Bookmark paper" }).click();
  await expect(card.getByRole("button", { name: "Remove bookmark" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Saved 1/ })).toBeVisible();
  await card.getByRole("link", { name: mathTitle }).click();
  await expect(page).toHaveURL(new RegExp(`/paper/${mathId}\\?`));
  await expect(page.getByRole("heading", { level: 1, name: mathTitle })).toBeVisible();
  await page.getByRole("link", { name: "Back to feed" }).click();
  await expect(page).toHaveURL(/\?field=Math$/);
  await page.getByRole("link", { name: /Saved 1/ }).click();
  await expect(page.getByRole("heading", { name: "Saved papers" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("article", { name: mathTitle })).toBeVisible();
  await page.getByRole("button", { name: "Remove bookmark" }).click();
  await expect(page.getByRole("heading", { name: "No saved papers yet" })).toBeVisible();
});

test("renders a shareable paper, reports clipboard results, and handles invalid links", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-write", "clipboard-read"]);
  const path = `/paper/${physicsId}`;
  await page.goto(path);
  await expect(page).toHaveTitle(`${physicsTitle} · Lattice`);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", physicsTitle);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", page.url());
  await expect(page.getByText("This paper and its authors are fictional.")).toBeVisible();

  await page.getByRole("button", { name: "Copy paper link" }).click();
  await expect(page.getByRole("button", { name: "Copied!" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toEqual(page.url());

  const missing = await page.goto("/paper/not-a-demo-id");
  expect(missing?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();

  await page.goto(`${path}?from=https://example.org/`);
  await expect(page.getByRole("link", { name: "Back to feed" })).toHaveAttribute("href", "/");
  await page.getByRole("link", { name: "Account options" }).click();
  await expect(page.getByRole("heading", { name: "Try a demo profile" })).toBeVisible();
});

test("copies the active feed slide and opens the shared proof at that slide", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-write", "clipboard-read"]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const card = page.getByRole("article", { name: mathTitle });
  await card.getByRole("button", { name: "Go to slide 3" }).click();
  await expect(card.getByText("Slide 3 / 4")).toBeVisible();
  await card.getByRole("button", { name: "Share current slide" }).click();
  await expect(card.getByRole("button", { name: "Copied!" })).toBeVisible();
  const url = await page.evaluate(() => navigator.clipboard.readText());
  expect(new URL(url).search).toBe("?slide=3");
  await page.goto(url);
  await expect(page.getByRole("heading", { name: "An exact count" })).toBeVisible();
  await expect(page.getByText("Slide 3 / 4")).toBeVisible();
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", "An exact count");
  await expect.poll(() => page.locator(".slide-viewport").evaluate((node) => Math.round(node.scrollLeft / node.clientWidth))).toBe(2);
});

test("tries account preferences, persistent likes, and a private demo discussion", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Tune your feed" }).click();
  await page.getByRole("textbox", { name: "Display name" }).fill("Proof reader");
  await page.getByRole("button", { name: "Math", exact: true }).click();
  await page.getByRole("button", { name: "Start demo profile" }).click();
  await page.getByRole("link", { name: "Back to feed" }).click();
  await expect(page.getByRole("article").first()).toHaveAccessibleName(mathTitle);
  await page.getByRole("button", { name: "Latest", exact: true }).click();
  await expect(page.getByRole("article").first()).toHaveAccessibleName(physicsTitle);
  const card = page.getByRole("article", { name: mathTitle });
  await card.getByRole("button", { name: "Like paper", exact: true }).click();
  await expect(card.getByRole("button", { name: "Unlike paper" })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(card.getByRole("button", { name: "Unlike paper" })).toBeVisible();
  await card.getByRole("button", { name: "Comments", exact: true }).click();
  const thread = page.getByRole("dialog", { name: "Comments" });
  await thread.getByRole("textbox", { name: "Write a comment" }).fill("The construction also handles self-pairs.");
  await thread.getByRole("button", { name: "Post comment" }).click();
  await expect(thread.getByText("The construction also handles self-pairs.")).toBeVisible();
  await thread.getByRole("button", { name: "Delete" }).click();
  await expect(thread.getByText("No comments yet.")).toBeVisible();
  await thread.getByRole("button", { name: "Close comments" }).click();
  await page.getByRole("link", { name: "Account options" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("link", { name: "Lattice home" }).click();
  await expect(card.getByRole("link", { name: "Sign in to like paper" })).toBeVisible();
  await card.getByRole("button", { name: "Comments", exact: true }).click();
  await expect(thread.getByRole("link", { name: "Sign in" })).toBeVisible();
});

test("passes automated accessibility checks on the feed", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("article")).toHaveCount(4);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(violations).toEqual([]);
});

test("supports native touch swipes and vertical scrolling", async ({ page, context }, info) => {
  test.skip(info.project.name !== "mobile", "The mobile project emulates a touch display");
  await page.goto("/");
  const first = page.getByRole("article", { name: physicsTitle });
  const viewport = first.locator(".slide-viewport");
  await viewport.scrollIntoViewIfNeeded();
  const bounds = await viewport.boundingBox();
  if (!bounds) throw new Error("Missing carousel bounds");

  const touch = await context.newCDPSession(page);
  const x = Math.round(bounds.x + bounds.width * 0.84);
  const y = Math.round(bounds.y + Math.min(bounds.height * 0.33, 100));
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  for (let step = 1; step <= 8; step++) {
    await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: Math.round(x - bounds.width * 0.68 * step / 8), y }] });
  }
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(first.getByText("Slide 2 / 4")).toBeVisible();

  const before = await page.evaluate(() => window.scrollY);
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  for (let step = 1; step <= 9; step++) {
    await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - step * 18 }] });
  }
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before);
  await expect(first.getByText("Slide 2 / 4")).toBeVisible();
});

test("leads with a graphic and exposes the linked demo evidence and enlarged view", async ({ page }) => {
  await page.goto("/");
  const first = page.getByRole("article", { name: physicsTitle });
  await expect(first.getByRole("heading", { name: "Interior dephasing slows edge leakage" })).toBeVisible();
  await expect(first.locator(".quantum-sites")).toHaveCount(2);
  await first.getByRole("button", { name: "View source" }).click();
  const dialog = page.getByRole("dialog", { name: "Source evidence" });
  await expect(dialog.getByText("Demo results")).toBeVisible();
  await expect(dialog.getByText(/timing errors alone/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(first.getByRole("button", { name: "View source" })).toBeFocused();

  await page.goto(`/paper/${mathId}`);
  await page.getByRole("button", { name: "Enlarge graphic" }).click();
  const enlarged = page.getByRole("dialog", { name: "Each separated pair adds a full interval" });
  await expect(enlarged.locator(".number-line-band")).toHaveCount(3);
  await enlarged.getByRole("button", { name: "Zoom in" }).click();
  await expect(enlarged.getByLabel("Zoom level")).toHaveText("150%");
  await enlarged.getByRole("button", { name: "Close" }).click();
  await expect(enlarged).not.toBeVisible();
});

test("renders editorial art only on the cover and exact timing marks on later slides", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  if (info.project.name === "mobile") await page.setViewportSize({ width: 360, height: 844 });
  await page.goto("/paper/demo-moon-transit-timing");
  const active = page.locator('.slide[aria-hidden="false"]');
  await expect(active.locator(".cover-illustration img")).toBeVisible();
  await expect(active.locator(".cover-illustration img")).toHaveAttribute("src", "/explainers/astronomy.webp");
  await expect.poll(() => active.locator("img").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);

  await page.getByRole("button", { name: "Go to slide 2" }).click();
  await expect(active.locator(".cover-illustration")).toHaveCount(0);
  await expect(active.locator('[data-track="original"] .arrival-mark')).toHaveCount(5);
  await expect(active.locator('[data-track="shifted"] .arrival-mark')).toHaveCount(5);
  await expect(active.locator(".arrival-mark[data-shifted=true]")).toHaveCount(2);
  await expect(active.getByText("Precision weights", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Go to slide 3" }).click();
  await expect(active.locator(".uncertainty-band i")).toHaveCount(2);
  const centers = await active.locator(".uncertainty-band i").evaluateAll((dots) =>
    dots.map((dot) => dot.getBoundingClientRect().x));
  expect(centers).toHaveLength(2);
  expect(Math.abs(centers[0] - centers[1])).toBeLessThan(1);

  await page.getByRole("button", { name: "Go to slide 4" }).click();
  await expect(active.locator(".candidate-causes")).toContainText("Other planet");
  await expect(active.locator(".effect-timing")).toContainText("Timing shift");
  await expect.poll(() => page.locator(".slide-viewport").evaluate((viewport) => {
    const slide = viewport.querySelector('.slide[aria-hidden="false"]');
    return slide ? Math.abs(viewport.clientHeight - slide.getBoundingClientRect().height) : Infinity;
  })).toBeLessThan(1);
});

test("keeps the equations and full proof explanation readable", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  if (info.project.name === "mobile") await page.setViewportSize({ width: 360, height: 844 });
  await page.goto(`/paper/${mathId}`);
  const active = page.locator('.slide[aria-hidden="false"]');
  await expect(active.locator(".technical-copy")).toHaveCount(0);
  await expect(active.locator("figcaption p")).toContainText("exact sumset count");

  await page.getByRole("button", { name: "Go to slide 2" }).click();
  await expect(active.getByRole("heading", { name: "Every block pair produces a full integer interval" })).toBeVisible();
  await expect(active.locator(".technical-copy p")).toHaveCount(2);
  await expect(active.locator(".technical-copy > :first-child")).toHaveAttribute("aria-label", "Equation");
  await expect(active.locator(".technical-copy .katex")).toHaveCount(2);
  await expect(active.locator(".technical-copy .katex").first()).toBeVisible();
  await expect(active.locator(".technical-copy")).toContainText("every intermediate offset occurs");
  await expect.poll(() => page.locator(".slide-viewport").evaluate((viewport) => {
    const slide = viewport.querySelector('.slide[aria-hidden="false"]');
    return slide ? Math.abs(viewport.clientHeight - slide.getBoundingClientRect().height) : Infinity;
  })).toBeLessThan(1);
  const lastParagraph = active.locator(".technical-copy p").last();
  await lastParagraph.scrollIntoViewIfNeeded();
  await expect(lastParagraph).toBeInViewport();

  await page.getByRole("button", { name: "Go to slide 4" }).click();
  await expect(active.getByText("Reasoning", { exact: true })).toBeVisible();
  await expect(active.locator(".technical-copy .katex")).toHaveCount(0);
  await expect(active.locator(".technical-copy p")).toHaveCount(2);
  await expect(active.locator(".technical-copy")).toContainText("repeated start sum");
});
