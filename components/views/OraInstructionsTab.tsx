import * as React from "react";
import { getTopic } from "@/lib/data";
import { getOra, getOraInstructions } from "@/lib/content";
import { OraInstructions } from "./OraInstructions";

/** ORA instructions, tab option: the Text component's sections on their own tab. */
export function OraInstructionsTab({ topicId }: { topicId: string }) {
  const topic = getTopic(topicId);
  if (!topic) return null;
  return <OraInstructions sections={getOraInstructions(getOra(topic))} mode="tab-page" />;
}
