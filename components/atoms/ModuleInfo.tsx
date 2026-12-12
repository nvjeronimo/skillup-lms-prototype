import * as React from "react";
import { Badge } from "@/components/atoms/Badge";
import { cn } from "@/lib/utils";
import styles from "./ModuleInfo.module.css";

export interface ModuleInfoProps {
  /** Module number eyebrow, e.g. "MODULE 01". */
  label: string;
  topicsCompleted: number;
  topicsTotal: number;
  /** Hide the "· x of y topics" progress part (module number only). */
  showTopicProgress?: boolean;
  /** Status = Module Completed: everything turns success and a 14px check trails the count. */
  isCompleted?: boolean;
  className?: string;
}

/**
 * DS `LMS / Module Info` (Status = Module In progress · Module Completed).
 * One horizontal row, 8px gap: module number (Overline/Medium, tertiary) ·
 * separator (Caption/Medium, disabled) · "x of y topics" (Overline/Medium; "topics" since the
 * Course Journey, promoted by Nelson, 27 Oct 2026).
 * A completed module shows the number and the soft success Badge "Completed", the badge of
 * every completed module, course and program (Nelson, 25 Oct 2026; it replaced the green
 * "x of y" + check).
 * In a narrow column (the Course Journey sidebar under 240px of label room) it shortens to
 * "M03 · 0 of 21" so it stays on one line (Nelson, 12 Dec 2026); screen readers still hear
 * "Module 03 · 0 of 21 topics".
 */
/** "Module 03" → "M03": the short eyebrow of a narrow column. */
function shortLabel(label: string) {
  return label.replace(/^module\s*/i, "M");
}

/** Full text, or its short form when the column is narrow (container query in the CSS). */
function Narrowable({ full, short }: { full: string; short: string }) {
  return (
    <>
      <span className={styles.full}>{full}</span>
      <span className={styles.short} aria-hidden>
        {short}
      </span>
    </>
  );
}

export function ModuleInfo({
  label,
  topicsCompleted,
  topicsTotal,
  showTopicProgress = true,
  isCompleted = false,
  className,
}: ModuleInfoProps) {
  if (isCompleted && showTopicProgress) {
    return (
      <span className={cn(styles.row, className)}>
        <span className={cn("sk-text-label-small-medium", styles.label)}>
          <Narrowable full={label} short={shortLabel(label)} />
        </span>
        <Badge variant="soft" color="success">
          Completed
        </Badge>
      </span>
    );
  }
  return (
    // 18px row: pinned to the Overline height (label-small, 12/18 since the
    // no-text-below-12 decision) so the Caption separator dot centres inside it.
    <span className={cn(styles.row, styles.pinned, className)}>
      <span className={cn("sk-text-label-small-medium", styles.label)}>
        <Narrowable full={label} short={shortLabel(label)} />
      </span>
      {showTopicProgress ? (
        <>
          <span className={cn("sk-text-body-small-medium", styles.separator)} aria-hidden>
            ·
          </span>
          <span className={cn("sk-text-label-small-medium", styles.label)}>
            <Narrowable
              full={`${topicsCompleted} of ${topicsTotal} topics`}
              short={`${topicsCompleted} of ${topicsTotal}`}
            />
          </span>
        </>
      ) : null}
    </span>
  );
}
