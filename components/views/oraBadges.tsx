import { Check, type LucideIcon } from "lucide-react";
import { Badge, type BadgeColor } from "@/components/atoms/Badge";

/**
 * DS Badge colours an ORA status or action badge may use. Completed steps use the
 * soft status `success`, never the strong accent `green` (accents strong, statuses soft).
 * Waiting / Closed / Cancelled keep the hues Figma ORA Ready binds on those labels.
 */
export type OraBadgeColor = Extract<BadgeColor, "success" | "brand" | "gray" | "yellow" | "red">;

/**
 * One ORA status or action badge. `leftIcon` is data: only a completed step sets it.
 * The colour never decides whether the check renders.
 */
export type OraBadgeSpec = {
  label: string;
  color: OraBadgeColor;
  leftIcon?: LucideIcon;
};

/** Step-row badges whose label does not depend on a count. */
export const ORA_BADGES = {
  complete: { label: "Complete", color: "success", leftIcon: Check },
  inProgress: { label: "In progress", color: "brand" },
  notAvailable: { label: "Not available", color: "gray" },
  waiting: { label: "Waiting", color: "yellow" },
  closed: { label: "Closed", color: "red" },
  cancelled: { label: "Cancelled", color: "red" },
} as const satisfies Record<string, OraBadgeSpec>;

/** Peer step once the quota is met, including "0 completed" after an early staff grade. */
export function oraReviewsCompleted(count: number): OraBadgeSpec {
  return { label: `${count} completed`, color: "success", leftIcon: Check };
}

/** Peer step while the learner still owes reviews. */
export function oraReviewsProgress(given: number, required: number): OraBadgeSpec {
  return { label: `${given} of ${required} completed`, color: "brand" };
}

/** The assessment-template label on the response step (Peer-graded project, and the rest). */
export function oraTemplateBadge(label: string): OraBadgeSpec {
  return { label, color: "brand" };
}

/**
 * A finished step row: the success top rule follows the check icon, not the badge colour.
 * A success badge without a check (Marked as completed) is not a finished step row.
 */
export function oraStepDone(badge: OraBadgeSpec): boolean {
  return badge.leftIcon === Check;
}

/** Every badge an ORA screen can show, for stories and tests. */
export function oraBadgeCatalog(): { id: string; badge: OraBadgeSpec }[] {
  return [
    { id: "Complete", badge: ORA_BADGES.complete },
    { id: "N completed", badge: oraReviewsCompleted(1) },
    { id: "0 completed", badge: oraReviewsCompleted(0) },
    { id: "N of M completed", badge: oraReviewsProgress(1, 3) },
    { id: "In progress", badge: ORA_BADGES.inProgress },
    { id: "Not available", badge: ORA_BADGES.notAvailable },
    { id: "Waiting", badge: ORA_BADGES.waiting },
    { id: "Closed", badge: ORA_BADGES.closed },
    { id: "Cancelled", badge: ORA_BADGES.cancelled },
    { id: "Peer-graded project", badge: oraTemplateBadge("Peer-graded project") },
    { id: "Graded by the course team", badge: oraTemplateBadge("Graded by the course team") },
    { id: "Self-assessed project", badge: oraTemplateBadge("Self-assessed project") },
  ];
}

/** Soft sm DS Badge. The only way an ORA status or action badge renders. */
export function OraBadge({ badge, className }: { badge: OraBadgeSpec; className?: string }) {
  return (
    <Badge
      color={badge.color}
      variant="soft"
      size="sm"
      leftIcon={badge.leftIcon}
      className={className}
    >
      {badge.label}
    </Badge>
  );
}
