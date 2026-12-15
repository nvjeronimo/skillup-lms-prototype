#!/usr/bin/env node
/**
 * Smoke test of the production build. Opens a few routes of `vite preview` in Chrome and fails
 * when a page throws, has no <h1>, or lands on "Page not found".
 *
 * Why: on 10 Dec 2026 every production page was blank (a chunk cycle in the build, PR 511),
 * while typecheck, lint, the tests and `vite build` all passed. Only loading the built app shows
 * that kind of break.
 *
 * It needs `playwright-core`, which is not a project dependency (no lockfile change). CI installs
 * it in a temporary folder and copies this script there; it drives the Chrome already on the
 * runner. Locally:
 *
 *   pnpm build && pnpm preview --port 4173 &
 *   mkdir -p /tmp/smoke && cp scripts/smoke-preview.mjs /tmp/smoke/ && cd /tmp/smoke \
 *     && npm i --no-save playwright-core@1.65.2 && BASE_URL=http://localhost:4173 node smoke-preview.mjs
 */
import { chromium } from "playwright-core";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:4173";

/** Platform pages, the player (video, reading, the Downloads tab) and a course page. */
const ROUTES = [
  "/platform/dashboard",
  "/platform/my-learning",
  "/platform/certificates",
  "/platform/calendar",
  "/platform/course/six-sigma",
  "/course/capstone/topic/cap-t1",
  "/course/capstone/topic/cap-t1/downloads",
  "/course/capstone/topic/cap-t2",
  "/course/six-sigma/topic/m3-t1",
];

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const failures = [];

for (const route of ROUTES) {
  const errors = [];
  const onError = (error) => errors.push(error.message);
  page.on("pageerror", onError);
  try {
    await page.goto(BASE_URL + route, { waitUntil: "networkidle", timeout: 30_000 });
    await page.locator("h1").first().waitFor({ timeout: 10_000 });
  } catch (error) {
    errors.push(`no <h1>: ${error.message.split("\n")[0]}`);
  }
  const title = await page.title();
  if (/not found/i.test(title)) errors.push(`landed on "${title}"`);
  page.off("pageerror", onError);

  console.log(`${errors.length ? "FAIL" : "ok  "} ${route}  (${title})`);
  for (const message of errors) console.log(`       ${message}`);
  if (errors.length) failures.push(route);
}

await browser.close();

if (failures.length) {
  console.error(`\n${failures.length} of ${ROUTES.length} routes failed.`);
  process.exit(1);
}
console.log(`\nAll ${ROUTES.length} routes render.`);
