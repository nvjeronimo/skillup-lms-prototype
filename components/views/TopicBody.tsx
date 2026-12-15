import * as React from "react";
import { TranscriptTab } from "./TranscriptTab";
import { ReadingView } from "./ReadingView";
import { AssessmentView } from "./AssessmentView";
import { ActivityView } from "./ActivityView";
import { LabView } from "./LabView";
import { OraView } from "./OraView";
import { LessonPageView } from "./LessonPageView";
import { PodcastView } from "./PodcastView";
import { ViltView } from "./ViltView";
import { BlockedView } from "./BlockedView";
import { LockedView } from "./LockedView";
import { topicFamily } from "@/lib/content";
import { getTopic } from "@/lib/data";
import { InlineAlert } from "@/components/atoms/InlineAlert";
import { useLmsStore } from "@/lib/store";

/** Primary (default-route) content for a topic, chosen by its type. */
export function TopicBody({ topicId, courseSlug }: { topicId: string; courseSlug: string }) {
  const topic = getTopic(topicId);
  if (!topic) return null;
  if (topic.locked) return <LockedView topicId={topicId} />;

  switch (topicFamily(topic.type)) {
    case "video":
      return <TranscriptTab topicId={topicId} courseSlug={courseSlug} />;
    case "reading":
      return <ReadingView topicId={topicId} />;
    case "assessment":
    case "graded":
      return <AssessmentView topicId={topicId} courseSlug={courseSlug} />;
    case "activity":
      return <ActivityView topicId={topicId} />;
    case "lab":
      return <LabView topicId={topicId} courseSlug={courseSlug} />;
    case "ora":
      return <OraSlot topicId={topicId} />;
    case "lessonPage":
      return <LessonPageView topicId={topicId} />;
    case "podcast":
      return <PodcastView topicId={topicId} />;
    case "vilt":
      return <ViltView topicId={topicId} />;
    case "blocked":
      return <BlockedView topicId={topicId} />;
    default:
      return <ReadingView topicId={topicId} />;
  }
}

/**
 * Open edX, viewing as a specific learner: only blocks that keep all their state in XBlock fields
 * render (`show_in_read_only_mode`), so the learner's own data is never touched. ORA (edx-ora2)
 * stores submissions outside those fields and does not set it, so the LMS shows one line in its
 * place (lms courseware/masquerade.py `filter_displayed_blocks`). As Audit or Learner the staff
 * member stays themselves and sees the ORA as usual. Open edX says "a specific student"; SkillUp
 * says learner (Nelson, 14 Dec 2026).
 */
function OraSlot({ topicId }: { topicId: string }) {
  const asLearner = useLmsStore((s) => s.staffView.as === "specific" && Boolean(s.staffView.user));
  if (!asLearner) return <OraView topicId={topicId} />;
  return (
    <InlineAlert
      tone="info"
      title="This type of component cannot be shown while viewing the course as a specific learner."
      description="Stop viewing as to see it as staff."
    />
  );
}
