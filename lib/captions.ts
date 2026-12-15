import { tsToSeconds } from "@/lib/utils";
import type { TranscriptLine } from "@/lib/types";

/**
 * A caption shows at most two lines, on every player size (Nelson, 15 Dec 2026; the Netflix and
 * BBC subtitle guides also cap a subtitle at two lines). On the phone a long cue filled the video. A cue that wraps to more is split into blocks shown one after the other
 * (splitCaption). The player measures the wrapped lines and lowers the block size until a block
 * fits (useCaptionBudget in VideoPlayer.tsx), so the limit follows the real width and type.
 */
export const CAPTION_MAX_LINES = 2;

/**
 * The block size, in characters, that fits CAPTION_MAX_LINES lines: the width a line can use
 * divided by the caption's average character width, times the lines, less 15% for the words that
 * do not fill a line. Never under 12, so one long word still shows (it wraps with overflow-wrap).
 */
export function captionBudget(lineWidth: number, charWidth: number): number {
  if (!(lineWidth > 0) || !(charWidth > 0)) return Infinity;
  return Math.max(12, Math.floor((lineWidth / charWidth) * CAPTION_MAX_LINES * 0.85));
}

/** Where a block may end, in order of preference: after a sentence, then after a comma or a clause. */
const SENTENCE_END = /(?<=[.!?…])\s+/;
const CLAUSE_END = /(?<=[,;:–—])\s+/;

/** Packs pieces, in order, into as few blocks of at most `max` characters as fit. */
function pack(pieces: string[], max: number): string[] | null {
  const blocks: string[] = [];
  let current = "";
  for (const piece of pieces) {
    if (piece.length > max) return null;
    const joined = current ? `${current} ${piece}` : piece;
    if (joined.length <= max) current = joined;
    else {
      blocks.push(current);
      current = piece;
    }
  }
  if (current) blocks.push(current);
  return blocks;
}

/** A block with fewer words than this is too short to stand alone (an orphan). */
const MIN_BLOCK_WORDS = 3;

const words = (block: string) => block.split(/\s+/).filter(Boolean);
const ENDS_SENTENCE = /[.!?…]["”’)]?$/;

/**
 * No orphan block (Nelson, 15 Dec 2026). A fragment of one or two words, such as "is higher." after
 * a long block, flashes by and reads as a scrap; subtitle guides avoid one- or two-word lines for
 * the same reason. Such a block joins its neighbour when the two fit one block; otherwise words
 * move from the neighbour into it until it has MIN_BLOCK_WORDS, keeping both within `max`. A short
 * block that is a whole sentence ("Welcome back.") stays as it is.
 */
export function balanceBlocks(blocks: string[], max: number): string[] {
  const out = [...blocks];
  for (let i = 0; i < out.length; i++) {
    if (out.length < 2 || words(out[i]).length >= MIN_BLOCK_WORDS) continue;
    const wholeSentence = ENDS_SENTENCE.test(out[i]) && (i === 0 || ENDS_SENTENCE.test(out[i - 1]));
    if (wholeSentence) continue;
    // Pair with the block before it, unless that one ends a sentence (then the fragment starts the
    // next sentence and belongs with the block after it).
    const afterSentence = i > 0 && ENDS_SENTENCE.test(out[i - 1]);
    const j = i > 0 && (!afterSentence || i + 1 >= out.length) ? i - 1 : i + 1;
    const [a, b] = j < i ? [j, i] : [i, j];
    const joined = `${out[a]} ${out[b]}`;
    if (joined.length <= max) {
      out.splice(a, 2, joined);
      i = Math.max(-1, a - 1);
      continue;
    }
    const left = words(out[a]);
    const right = words(out[b]);
    const short = j < i ? right : left;
    const long = j < i ? left : right;
    while (short.length < MIN_BLOCK_WORDS && long.length > MIN_BLOCK_WORDS) {
      const next = j < i ? [long[long.length - 1], ...short] : [...short, long[0]];
      if (next.join(" ").length > max) break;
      if (j < i) short.unshift(long.pop() as string);
      else short.push(long.shift() as string);
    }
    out[a] = left.join(" ");
    out[b] = right.join(" ");
  }
  return out;
}

/**
 * Splits a cue that is too long for the player into blocks shown one after the other (Nelson,
 * 11 Dec 2026). Each block is whole text, never cut with "…". A block ends after a sentence when
 * it can, otherwise after a comma or a clause, and only as a last resort between two words. No
 * block is left with one or two words (balanceBlocks).
 */
export function splitCaption(text: string, max: number): string[] {
  if (text.length <= max) return [text];
  return balanceBlocks(splitPieces(text, max), max);
}

function splitPieces(text: string, max: number): string[] {
  const sentences = text.split(SENTENCE_END);
  const bySentence = pack(sentences, max);
  if (bySentence) return bySentence;
  const clauses = sentences.flatMap((s) => s.split(CLAUSE_END));
  const byClause = pack(clauses, max);
  if (byClause) return byClause;
  // A clause longer than a block is cut between words into its own blocks; the rest still end
  // after a comma.
  const pieces = clauses.flatMap((c) => (c.length > max ? (pack(c.split(/\s+/), max) ?? [c]) : [c]));
  return pack(pieces, max) ?? [text];
}

interface CaptionOptions {
  /** Longest block, in characters. Infinity (the default) shows each cue whole. */
  maxChars?: number;
  /** When the last cue ends: the video's duration. */
  endSeconds?: number;
}

/**
 * The caption for the current time: the last line that has started, or the first one. The whole
 * line, never cut with "…" (Nelson, 11 Dec 2026). A line longer than `maxChars` is split into
 * blocks that share the line's time in proportion to their length.
 */
export function captionAt(
  cues: Pick<TranscriptLine, "ts" | "text">[],
  seconds: number,
  { maxChars = Infinity, endSeconds }: CaptionOptions = {},
): string | null {
  if (cues.length === 0) return null;
  let index = 0;
  cues.forEach((cue, i) => {
    if (tsToSeconds(cue.ts) <= seconds) index = i;
  });
  const line = cues[index];
  const blocks = splitCaption(line.text, maxChars);
  if (blocks.length === 1) return blocks[0];
  const start = tsToSeconds(line.ts);
  const next = cues[index + 1];
  const end = next ? tsToSeconds(next.ts) : Math.max(endSeconds ?? 0, start + blocks.length * 5);
  const elapsed = (seconds - start) / Math.max(1, end - start);
  const total = blocks.reduce((sum, b) => sum + b.length, 0);
  let reached = 0;
  for (const block of blocks) {
    reached += block.length / total;
    if (elapsed < reached) return block;
  }
  return blocks[blocks.length - 1];
}
