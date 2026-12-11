import { tsToSeconds } from "@/lib/utils";
import type { TranscriptLine } from "@/lib/types";

/**
 * The caption for the current time: the last line that has started, or the first one. The whole
 * line, never cut: the overlay wraps it (Nelson, 11 Dec 2026; the 72-character cut ended every
 * longer line with "…").
 */
export function captionAt(
  cues: Pick<TranscriptLine, "ts" | "text">[],
  seconds: number,
): string | null {
  if (cues.length === 0) return null;
  let line = cues[0];
  for (const cue of cues) {
    if (tsToSeconds(cue.ts) <= seconds) line = cue;
  }
  return line.text;
}
