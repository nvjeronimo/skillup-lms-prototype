import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const css = readFileSync(
  fileURLToPath(new URL("../components/platform/course/CourseDetailView.module.css", import.meta.url)),
  "utf8",
);

describe("course detail tabs between 768 and 1023", () => {
  it("wraps the search onto its own row so tab labels are not clipped", () => {
    const block =
      css.match(/@media \(min-width: 768px\) and \(max-width: 1023\.98px\) \{[\s\S]*?\n\}/)?.[0] ?? "";
    expect(block).toMatch(/flex-wrap:\s*wrap/);
    expect(block).toMatch(/width:\s*100%/);
  });
});
