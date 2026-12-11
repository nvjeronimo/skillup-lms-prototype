/**
 * Content type belongs on the badge, never glued to the title (Nelson Jerónimo, 3 Dec 2026).
 * A title may still start with the word ("Reading a threat report", "Video advertising: …").
 * What is forbidden is the type label as a prefix ("Reading:", "Practice Quiz:", "Lab:") or a
 * question-count suffix ("(1 Question)").
 */

/** Type labels that must not be glued to a title with a colon. Longest first. */
const TYPE_PREFIX =
  /^(?:practice quiz|graded quiz|final exam|final quiz|final project|capstone project|programming assignment|practice assignment|graded assignment|open response|knowledge check|role play|live session|reading|video|quiz|lab|project|recording|dialogue|activity|podcast):\s+/i;

const QUESTION_SUFFIX = /\(\s*\d+\s+questions?\s*\)\s*$/i;

/** The course name is a proper title, not a Project topic with a type prefix. */
const COURSE_NAME = "Capstone Project: AI-First Marketing System";

export function hasGluedTypePrefix(title: string): boolean {
  const trimmed = title.trim();
  if (trimmed === COURSE_NAME) return false;
  return TYPE_PREFIX.test(trimmed);
}

export function hasQuestionCountSuffix(title: string): boolean {
  return QUESTION_SUFFIX.test(title.trim());
}

/** Title with a leading type label and a trailing question count removed. */
export function stripTypePrefix(title: string): string {
  const trimmed = title.trim();
  if (trimmed === COURSE_NAME) return trimmed;
  return trimmed.replace(TYPE_PREFIX, "").replace(QUESTION_SUFFIX, "").trim();
}
