import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { build } from "vite";

/**
 * Production topic routes throw
 * `TypeError: Cannot read properties of undefined (reading 'course')`
 * at `lib/courses/sample-page.ts` (`outline.course`) when the outline JSON is
 * inlined into a learner-data chunk that is still initializing. Fresh storage
 * and an old `sk-lms-demo` blob fail the same way: the throw is during module
 * init, before the store reads localStorage.
 */
describe("production course outline chunk", () => {
  it("initializes the outline before a topic route reads .course", async () => {
    const outDir = mkdtempSync(path.join(tmpdir(), "lms-outline-"));
    await build({
      configFile: path.resolve("vite.config.ts"),
      build: { outDir, emptyOutDir: true, sourcemap: false },
      logLevel: "error",
    });

    const html = readFileSync(path.join(outDir, "index.html"), "utf8");
    const entry = html.match(/assets\/(index-[^"]+\.js)/)?.[1];
    expect(entry, "production index chunk").toBeTruthy();

    let failure = "";
    try {
      await import(pathToFileURL(path.join(outDir, "assets", entry!)).href);
    } catch (error) {
      failure = error instanceof Error ? `${error.name}: ${error.message}\n${error.stack ?? ""}` : String(error);
    }

    // Module init must get past the course corpus. A later DOM error (this test has no
    // document) is fine; an uninitialized binding in a learner-data chunk is the crash.
    expect(failure).not.toContain("reading 'course'");
    expect(failure).not.toContain("is not a function");
    expect(failure).not.toMatch(/learner-data-[^.\s]+\.js/);
  }, 60_000);
});
