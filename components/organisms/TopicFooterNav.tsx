import * as React from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import { CourseProgressionButton, type Milestone } from "./CourseProgressionButton";
import { cn } from "@/lib/utils";
import { fadesOnMount, rememberFooterPosition } from "@/lib/motion/footerPosition";
import styles from "./TopicFooterNav.module.css";

export interface TopicFooterNavProps {
  /** The course the player shows: "n of N" only cross-fades between topics of one course. */
  courseSlug?: string;
  position: number;
  total: number;
  title: string;
  milestone?: Milestone;
  previousDisabled?: boolean;
  /** False on a course package (a SCORM course of one topic): no Previous at all. */
  showPrevious?: boolean;
  nextDisabled?: boolean;
  /** The current topic is complete: Next turns Brand/Primary. */
  topicComplete?: boolean;
  onPrevious?: () => void;
  onNext?: () => void;
  /** Mobile (<768): title hidden, counter only, milestone captions hidden. */
  compact?: boolean;
  className?: string;
}

/**
 * DS `LMS / Topic Footer Nav` (Default V1): 12/16 padding, 16px gap, 1px top
 * hairline, 8px bottom corners (Radius/fixed-md), three equal columns —
 * Previous (neutral outline) · Unit info ("n of N" Body/Small/Semibold over the title, Caption/Regular, both
 * text-tertiary) · Next (`LMS / Course Progression Button`, right-aligned).
 *
 * Responsive rules (also annotated on the Figma component):
 * - Desktop ≥1024 and Tablet 768–1023: the full row above. Previous is the word
 *   "Previous".
 * - Mobile <768: same padding; the topic title is hidden (the paginator stays) and
 *   milestone captions are hidden. The side columns hug their buttons (8px gap) and
 *   a milestone label may wrap to two lines. Previous is an icon-only arrow-left
 *   button (Figma `3985:61038`, Reading `5685:175603`; Nelson's SKO match review,
 *   28 Oct 2026), named "Previous" for assistive tech.
 *   Mobile standard (Nelson, 9 Dec 2026): Previous icon-only, Next text + arrow,
 *   counter only. The sm control is 36px in the DS; larger touch targets are on by
 *   default under 768px (app/layout.tsx THEME_INIT_SCRIPT, globals.css
 *   [data-large-targets]), so the buttons measure 44 (Previous 44×44, Next 44 tall).
 * Next always reads "Next" + arrow; naming the next topic in the button is TBD.
 * Previous is disabled on the first topic, and hidden only on a course package (a SCORM course of
 * one topic, 4 Nov 2026), where there is nothing before it. Next is never hidden, and it is
 * disabled on the last topic.
 */
export function TopicFooterNav({
  courseSlug = "",
  position,
  total,
  title,
  milestone = "Topic",
  previousDisabled = false,
  showPrevious = true,
  nextDisabled = false,
  onPrevious,
  onNext,
  topicComplete = false,
  compact = false,
  className,
}: TopicFooterNavProps) {
  // Decided once per mount: did this course's footer show another number just before?
  // (The player remounts the footer on every topic; lib/motion/footerPosition remembers.)
  const [fadeOnMount] = React.useState(() => fadesOnMount(courseSlug, position));
  React.useEffect(() => {
    rememberFooterPosition(courseSlug, position);
  }, [courseSlug, position]);
  // A change while mounted is caught during render, so the new number never paints unfaded.
  const [seenPosition, setSeenPosition] = React.useState(position);
  const [changedInPlace, setChangedInPlace] = React.useState(false);
  if (seenPosition !== position) {
    setSeenPosition(position);
    setChangedInPlace(true);
  }
  const fade = changedInPlace || fadeOnMount;

  return (
    <nav
      aria-label="Topic navigation"
      className={cn(
        styles.nav,
        // Desktop/tablet: equal side columns keep the unit info centred, but a side never
        // shrinks below its content, so "Module completed" + "Go to next Module" pushes
        // the centre over instead of wrapping inside the sm button (36px where large
        // targets are off). On mobile, large targets raise that floor to 44px.
        // Mobile: the side columns hug their buttons and the milestone label may wrap.
        compact ? styles.compact : styles.full,
        className,
      )}
    >
      <div className={cn(styles.side, compact && styles.sideCompact)}>
        {!showPrevious ? null : compact ? (
          <Button
            variant="neutral"
            size="sm"
            iconOnly
            leftIcon={ArrowLeft}
            aria-label="Previous"
            disabled={previousDisabled}
            onClick={onPrevious}
          />
        ) : (
          <Button variant="neutral" size="sm" disabled={previousDisabled} onClick={onPrevious}>
            Previous
          </Button>
        )}
      </div>

      {/* Unit info: the paginator is the stronger element; the title sits under it
          on tablet/desktop and is dropped on mobile. */}
      {/* Mobile: the paginator never wraps ("3 of 25" on one line); the Next side gives way. */}
      <div className={cn(styles.info, compact ? styles.infoCompact : styles.infoFull)}>
        <p className={`sk-text-body-medium-semibold ${styles.position}`}>
          {/* A new number cross-fades in (short3); not a digit roll, and not on first paint. */}
          <span
            key={position}
            className={cn(styles.number, fade && "sk-animate-fade-short3")}
          >
            {position}
          </span>{" "}
          of {total}
        </p>
        {!compact ? (
          <p className={`sk-text-body-small-regular ${styles.title}`}>{title}</p>
        ) : null}
      </div>

      <div className={cn(styles.next, compact && styles.nextCompact)}>
        <CourseProgressionButton
          milestone={milestone}
          size="sm"
          compact={compact}
          disabled={nextDisabled}
          topicComplete={topicComplete}
          onClick={onNext}
        />
      </div>
    </nav>
  );
}
