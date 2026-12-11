import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");

describe("transcript language from 768 up", () => {
  it("uses semibold 13/18, label in text-default and the value in text-muted", () => {
    for (const path of [
      "../components/views/TranscriptTab.module.css",
      "../components/molecules/TranscriptControls.module.css",
    ]) {
      const css = read(path);
      const at = css.indexOf("SemiBold 13/18");
      const block = css.slice(at, at + 700);
      expect(block, path).toMatch(/font-weight:\s*600/);
      expect(block, path).toMatch(/--sk-type-size-text-xs/);
      expect(block, path).toMatch(/--sk-type-line-height-text-xs/);
      expect(block, path).toMatch(/color:\s*var\(--color-text-default\)/);
      expect(block, path).toMatch(/color:\s*var\(--color-text-muted\)/);
    }
  });
});

describe("sidebar progress weight", () => {
  it("sets Module N of N to body-small medium and keeps the success colour", () => {
    const tsx = read("../components/organisms/Sidebar.tsx");
    const at = tsx.indexOf("overallPct >= 100 ? styles.success : styles.ink");
    const progress = tsx.slice(at - 160, at + 80);
    expect(progress).toContain("sk-text-body-small-medium");
    expect(progress).not.toContain("sk-text-body-small-semibold");
    expect(progress).toContain("styles.success");
  });
});

describe("transcript seek target", () => {
  it("moves the row's vertical padding onto the seek button", () => {
    const css = read("../components/molecules/TranscriptLine.module.css");
    const line = css.match(/\.line \{[\s\S]*?\n\}/)?.[0] ?? "";
    const seek = css.match(/\.seek \{[\s\S]*?\n\}/)?.[0] ?? "";
    expect(line).toMatch(/padding-top:\s*0/);
    expect(line).toMatch(/padding-bottom:\s*0/);
    expect(seek).toMatch(/padding-top:\s*12px/);
    expect(seek).toMatch(/padding-bottom:\s*12px/);
    expect(seek).toMatch(/align-self:\s*stretch/);
  });
});
