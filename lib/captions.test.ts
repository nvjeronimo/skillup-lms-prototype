import { describe, expect, it } from "vitest";
import { captionAt, captionBudget, splitCaption } from "./captions";

const LONG =
  "Long-form content, such as an article, a guide or a newsletter, is where an assistant saves the most time and where it can go wrong for the longest.";
const TWO_SENTENCES =
  "Fourth, the edit, which is yours. Check every fact against its source, cut the padding and rewrite the opening. Assistants tend to begin with a sentence that could start any article.";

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

  it("shows a long line in blocks, one after the other, on a small player", () => {
    const cues = [
      { ts: "0:00", text: TWO_SENTENCES },
      { ts: "0:30", text: "Next" },
    ];
    const opts = { maxChars: 120 };
    const first = captionAt(cues, 1, opts);
    const last = captionAt(cues, 29, opts);
    expect(first).not.toBe(last);
    expect(`${first} ${last}`).toBe(TWO_SENTENCES);
  });
});

describe("splitCaption", () => {
  it("keeps a short line whole", () => {
    expect(splitCaption("Short line.", 120)).toEqual(["Short line."]);
  });

  it("ends blocks after a sentence when it can", () => {
    const blocks = splitCaption(TWO_SENTENCES, 120);
    expect(blocks).toEqual([
      "Fourth, the edit, which is yours. Check every fact against its source, cut the padding and rewrite the opening.",
      "Assistants tend to begin with a sentence that could start any article.",
    ]);
  });

  it("falls back to a comma when one sentence is too long", () => {
    const blocks = splitCaption(LONG, 80);
    expect(blocks.every((b) => b.length <= 80)).toBe(true);
    expect(blocks[0].endsWith(",")).toBe(true);
    expect(blocks.join(" ")).toBe(LONG);
  });

  it("never adds an ellipsis", () => {
    expect(splitCaption(LONG, 40).some((b) => b.includes("…"))).toBe(false);
  });
});

describe("captionBudget", () => {
  it("fits two lines of a 293px line at 8.5px a character", () => {
    expect(captionBudget(293, 8.5)).toBe(58);
  });
  it("never goes under 12 characters", () => {
    expect(captionBudget(40, 10)).toBe(12);
  });
  it("is unlimited before anything is measured", () => {
    expect(captionBudget(0, 8)).toBe(Infinity);
  });
});
