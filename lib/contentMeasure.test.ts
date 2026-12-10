import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");

describe("topic content measure", () => {
  it("stretches .measure to the full content width instead of shrinking to its text", () => {
    const css = read("../components/views/contentPadding.module.css");
    const rule = css.match(/\.measure\s*\{[^}]*\}/)?.[0] ?? "";
    expect(rule).toMatch(/box-sizing:\s*border-box/);
    expect(rule).toMatch(/width:\s*100%/);
    expect(rule).toMatch(/max-width:\s*calc\(1200px \+ 48px\)/);
    expect(rule).not.toMatch(/content-box/);
  });
});
