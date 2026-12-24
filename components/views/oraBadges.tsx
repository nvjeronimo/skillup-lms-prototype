import { Badge, type BadgeColor, type BadgeVariant } from "@/components/atoms/Badge";

/**
 * DS Badge colours an ORA status or action badge may use (SKO DS Badge 21889:541076,
 * ORA showcase 24740:291). Completed steps use `success`, never the strong accent `green`.
 * Cancelled uses `error` (soft error fill and error text). Closed stays the accent `red`.
 */
export type OraBadgeColor = Extract<
  BadgeColor,
  "success" | "brand" | "gray" | "yellow" | "red" | "error"
>;

/**
 * One ORA status or action badge. No ORA badge carries an icon (Icon leading = false).
 * `done` marks a finished step row (the success accent). It is not inferred from colour.
 */
export type OraBadgeSpec = {
  label: string;
  color: OraBadgeColor;
  /** DS Style. Soft is a fill with no stroke. Modern is page fill plus a 1px semantic stroke. */
  variant: Extract<BadgeVariant, "soft" | "modern">;
  /** Finished step: Complete and "X of N completed". Drives `.accItemDone`. */
  done?: boolean;
};

/** Step-row badges whose label does not depend on a count. All Size=sm, no icon. */
export const ORA_BADGES = {
  complete: { label: "Complete", color: "success", variant: "soft", done: true },
  inProgress: { label: "In progress", color: "brand", variant: "soft" },
  notAvailable: { label: "Not available", color: "gray", variant: "soft" },
  waiting: { label: "Waiting", color: "yellow", variant: "soft" },
  notStarted: { label: "Not started", color: "gray", variant: "soft" },
  notCompleted: { label: "Not completed", color: "gray", variant: "soft" },
  waitingStaff: { label: "Waiting for staff grade", color: "yellow", variant: "soft" },
  waitingAssessments: { label: "Waiting for assessments", color: "yellow", variant: "soft" },
  closed: { label: "Closed", color: "red", variant: "soft" },
  cancelled: { label: "Cancelled", color: "error", variant: "soft" },
} as const satisfies Record<string, OraBadgeSpec>;

/** Peer step once the quota is met, including "0 of N completed" after an early staff grade. */
export function oraReviewsCompleted(given: number, required: number): OraBadgeSpec {
  return {
    label: `${given} of ${required} completed`,
    color: "success",
    variant: "modern",
    done: true,
  };
}

/** Peer step while the learner still owes reviews. */
export function oraReviewsProgress(given: number, required: number): OraBadgeSpec {
  return { label: `${given} of ${required} completed`, color: "brand", variant: "modern" };
}

/** The assessment-template label on the response step (Peer-graded project, and the rest). */
export function oraTemplateBadge(label: string): OraBadgeSpec {
  return { label, color: "brand", variant: "soft" };
}

/** A finished step row. The success accent follows `done`, not colour or an icon. */
export function oraStepDone(badge: OraBadgeSpec): boolean {
  return badge.done === true;
}

/**
 * Fine-grained accordion row state for CSS. `data-state` stays the coarser
 * done / active / locked / idle used by the other explorations; Option 3
 * ("Elevated focus") draws from `data-ora-state` so waiting, closed and
 * cancelled are distinct from idle and locked.
 */
export type OraAccVisualState =
  | "done"
  | "active"
  | "waiting"
  | "locked"
  | "closed"
  | "cancelled"
  | "idle";

export function oraAccVisualState(
  badge: OraBadgeSpec | undefined,
  fallback: OraAccVisualState = "idle",
): OraAccVisualState {
  if (!badge) return fallback;
  if (oraStepDone(badge)) return "done";
  if (badge.label === ORA_BADGES.cancelled.label) return "cancelled";
  if (badge.label === ORA_BADGES.closed.label) return "closed";
  if (badge.label === ORA_BADGES.waiting.label) return "waiting";
  if (badge.label === ORA_BADGES.notAvailable.label) return "locked";
  if (badge.label === ORA_BADGES.inProgress.label) return "active";
  // Peer step while reviews are still owed: "N of M completed".
  if (badge.color === "brand" && badge.variant === "modern") return "active";
  return fallback;
}

/** Your grade row: not started, waiting, graded, or cancelled (zero). */
export function oraGradeVisualState(opts: {
  graded: boolean;
  cancelled: boolean;
  waiting: boolean;
}): OraAccVisualState {
  if (opts.graded) return "done";
  if (opts.cancelled) return "cancelled";
  if (opts.waiting) return "waiting";
  return "idle";
}

/**
 * Heading of the Your grade row, in Open edX's order (grade_mixin.render_grade): cancelled, graded,
 * waiting (every learner step done), not started (nothing submitted), else not completed.
 * A deadline does not change it. Without a grade the state is a badge, as on the step rows. With a
 * grade there is no badge: ORA has no pass mark, so a coloured one would read as passed or failed.
 */
export function oraGradeHeading(opts: {
  submitted: boolean;
  /** The learner has no step left to do. */
  stepsDone: boolean;
  cancelled: boolean;
  /** The published score, or null while there is none. */
  score: number | null;
  max: number;
  /** What is missing once the learner has finished. */
  waitingFor?: "assessments" | "staff grade";
}): { label: string; badge?: OraBadgeSpec } {
  if (opts.cancelled) return { label: `Your grade: 0 out of ${opts.max}` };
  if (opts.score !== null) return { label: `Your grade: ${opts.score} out of ${opts.max}` };
  const label = "Your grade";
  if (!opts.submitted) return { label, badge: ORA_BADGES.notStarted };
  if (!opts.stepsDone) return { label, badge: ORA_BADGES.notCompleted };
  return {
    label,
    badge:
      opts.waitingFor === "staff grade" ? ORA_BADGES.waitingStaff : ORA_BADGES.waitingAssessments,
  };
}

/** Every badge an ORA screen can show, for stories and tests. */
export function oraBadgeCatalog(): { id: string; badge: OraBadgeSpec }[] {
  return [
    { id: "Complete", badge: ORA_BADGES.complete },
    { id: "1 of 1 completed", badge: oraReviewsCompleted(1, 1) },
    { id: "3 of 3 completed", badge: oraReviewsCompleted(3, 3) },
    { id: "0 of 3 completed", badge: oraReviewsCompleted(0, 3) },
    { id: "N of M completed", badge: oraReviewsProgress(1, 3) },
    { id: "0 of 1 completed", badge: oraReviewsProgress(0, 1) },
    { id: "In progress", badge: ORA_BADGES.inProgress },
    { id: "Not available", badge: ORA_BADGES.notAvailable },
    { id: "Waiting", badge: ORA_BADGES.waiting },
    { id: "Not started", badge: ORA_BADGES.notStarted },
    { id: "Not completed", badge: ORA_BADGES.notCompleted },
    { id: "Waiting for staff grade", badge: ORA_BADGES.waitingStaff },
    { id: "Waiting for assessments", badge: ORA_BADGES.waitingAssessments },
    { id: "Closed", badge: ORA_BADGES.closed },
    { id: "Cancelled", badge: ORA_BADGES.cancelled },
    { id: "Peer-graded project", badge: oraTemplateBadge("Peer-graded project") },
    { id: "Graded by the course team", badge: oraTemplateBadge("Graded by the course team") },
    { id: "Self-assessed project", badge: oraTemplateBadge("Self-assessed project") },
  ];
}

/** DS Badge, Size=sm, no icon. The only way an ORA status or action badge renders. */
export function OraBadge({ badge, className }: { badge: OraBadgeSpec; className?: string }) {
  return (
    <Badge color={badge.color} variant={badge.variant} size="sm" className={className}>
      {badge.label}
    </Badge>
  );
}
