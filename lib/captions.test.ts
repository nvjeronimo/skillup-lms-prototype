import { describe, expect, it } from "vitest";
import { captionAt } from "./captions";

const LONG =
  "Long-form content, such as an article, a guide or a newsletter, is where an assistant saves the most time and where it can go wrong for the longest.";

describe("captionAt", () => {
  it("returns null with no cues", () => {
    expect(captionAt([], 10)).toBeNull();
  });

  it("returns the first line before any cue has started", () => {
    expect(captionAt([{ ts: "0:05", text: "First" }], 0)).toBe("First");
  });

  it("returns the last line that has started", () => {
    const cues = [
      { ts: "0:00", text: "One" },
      { ts: "0:10", text: "Two" },
      { ts: "0:20", text: "Three" },
    ];
    expect(captionAt(cues, 15)).toBe("Two");
  });

  it("returns a line longer than 72 characters whole, without an ellipsis", () => {
    expect(LONG.length).toBeGreaterThan(72);
    const shown = captionAt([{ ts: "0:00", text: LONG }], 3);
    expect(shown).toBe(LONG);
    expect(shown?.endsWith("…")).toBe(false);
  });
});
