import type { Metadata } from "@/lib/router";
import { OraInstructionsTab } from "@/components/views/OraInstructionsTab";
import { getTopic } from "@/lib/data";
import { pageTitle } from "@/lib/utils";

type Params = { params: { courseSlug: string; topicId: string } };

export function generateMetadata({ params }: Params): Metadata {
  const topic = getTopic(params.topicId);
  return { title: pageTitle(topic ? `Instructions · ${topic.title}` : "Instructions") };
}

export default function InstructionsPage({ params }: Params) {
  return <OraInstructionsTab topicId={params.topicId} />;
}
