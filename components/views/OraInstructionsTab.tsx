import * as React from "react";
import { getTopic } from "@/lib/data";
import { getOra, getOraInstructions, SKILLUP_EXAMPLE_ORA } from "@/lib/content";
import { useLmsStore } from "@/lib/store";
import { OraInstructions } from "./OraInstructions";

/** ORA instructions, tab option: the Text component's sections on their own tab. */
export function OraInstructionsTab({ topicId }: { topicId: string }) {
  const topic = getTopic(topicId);
  const content = useLmsStore((s) => s.oraContent);
  if (!topic) return null;
  const ora = content === "skillup" ? SKILLUP_EXAMPLE_ORA : getOra(topic);
  return <OraInstructions sections={getOraInstructions(ora)} mode="tab-page" />;
}
