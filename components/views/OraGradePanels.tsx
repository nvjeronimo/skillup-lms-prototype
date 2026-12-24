import * as React from "react";
import { CircleCheck } from "lucide-react";
import { Icon } from "@/lib/icons";
import { InlineAlert } from "@/components/atoms/InlineAlert";
import { cn } from "@/lib/utils";
import styles from "./OraGradePanels.module.css";

/**
 * "Your grade", two directions beside the DS ORA-Grade-Panel (Nelson, 23 Dec 2026). Figma: ICP ›
 * Exploration · ORA grade panel (9911:1216093). GradeStep in OraView works out the data, so every
 * direction shows the same Open edX facts; Test environment › Grade panel switches between them.
 */
export interface GradeCriterion {
  label: string;
  got: number;
  max: number;
  feedbackOnly: boolean;
  /** What each assessor chose, when more than one assessed the response. */
  assessors?: { who: string; choice: string }[];
}

export interface GradePanelProps {
  score: number;
  max: number;
  /** "85% · graded by the course team" */
  source: string;
  criteria: GradeCriterion[];
  breakdownLabel: string;
  peerPending: boolean;
  replacedPeer: boolean;
  selfScore?: number;
  feedback?: { from: string; text: string };
  /** Says which assessments do not count, when more than one assessed the response. */
  note?: string;
  /** Comments by assessor, when more than one commented: shown in place of `feedback`. */
  comments?: { from: string; text: string }[];
}

const PEER_PENDING = "Peer median: waiting for peer reviews";

function ReplacedAlert() {
  return (
    <InlineAlert
      tone="warning"
      title="This grade replaced the peer score"
      description="A member of the course team reviewed your submission. The course team's assessment always takes precedence over peer grading."
    />
  );
}

function CriterionScore({ criterion: c }: { criterion: GradeCriterion }) {
  if (c.feedbackOnly)
    return (
      <span className={`sk-text-body-small-regular ${styles.subtle} ${styles.score}`}>
        Feedback only
      </span>
    );
  return (
    <span
      className={cn(
        "sk-text-body-medium-bold",
        styles.score,
        c.got === c.max ? styles.success : styles.default,
      )}
    >
      {c.got} / {c.max}
    </span>
  );
}

function SelfRow({ score, max, className }: { score: number; max: number; className?: string }) {
  return (
    <div className={cn(styles.row, className)}>
      <span className={`sk-text-body-medium-regular ${styles.muted}`}>Your self-assessment</span>
      <span className={`sk-text-body-small-regular ${styles.muted} ${styles.score}`}>
        {score} / {max} · not counted
      </span>
    </div>
  );
}

function Feedback({ from, text }: { from: string; text: string }) {
  return (
    <>
      <span className={`sk-text-body-small-medium ${styles.overline}`}>{from}</span>
      <p className={`sk-text-body-medium-regular ${styles.default}`}>{text}</p>
    </>
  );
}

/**
 * Open edX lists every assessor per criterion (staff, then peer median, then self) with the option
 * they chose. Only the assessment that counts has points, so the others show the option alone.
 */
function Assessors({ items }: { items: { who: string; choice: string }[] }) {
  return (
    <dl className={`sk-text-body-small-regular ${styles.assessors}`}>
      {items.map((a) => (
        <div key={a.who} className={styles.assessor}>
          <dt className={styles.muted}>{a.who}</dt>
          <dd className={styles.default}>{a.choice}</dd>
        </div>
      ))}
    </dl>
  );
}

/** 1 · Ledger, the main one: one table that adds up, criteria first and the total last. */
export function GradeLedger({
  score,
  max,
  source,
  criteria,
  breakdownLabel,
  replacedPeer,
  selfScore,
  feedback,
  note,
  comments,
}: GradePanelProps) {
  return (
    <section className={styles.panel} aria-label="Grade" data-grade-style="ledger">
      {replacedPeer ? <ReplacedAlert /> : null}
      <div className={styles.ledger}>
        {criteria.length > 0 ? (
          <>
            <div className={`${styles.stack} ${styles.ledgerHead}`}>
              <span className={`sk-text-body-small-medium ${styles.overline}`}>
                {breakdownLabel}
              </span>
              {note ? (
                <span className={`sk-text-body-small-regular ${styles.muted}`}>{note}</span>
              ) : null}
            </div>
            <ul>
              {criteria.map((c) => (
                <li key={c.label} className={styles.ledgerRow}>
                  <div className={styles.row}>
                    <span className={`sk-text-body-medium-regular ${styles.default}`}>
                      {c.label}
                    </span>
                    <CriterionScore criterion={c} />
                  </div>
                  {c.assessors ? <Assessors items={c.assessors} /> : null}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        <div className={`${styles.row} ${styles.total}`}>
          <span className={styles.stack}>
            <span className={`sk-text-body-medium-semibold ${styles.default}`}>Total</span>
            <span className={`sk-text-body-small-regular ${styles.muted}`}>{source}</span>
          </span>
          <span className={`sk-text-headline-medium-bold ${styles.default} ${styles.score}`}>
            {score} / {max}
          </span>
        </div>
        {typeof selfScore === "number" ? (
          <SelfRow score={selfScore} max={max} className={styles.ledgerRow} />
        ) : null}
      </div>
      {comments ? (
        <div className={styles.comments}>
          <span className={`sk-text-body-small-medium ${styles.overline}`}>Comments</span>
          {comments.map((c) => (
            <div key={c.from} className={styles.feedback}>
              <span className={`sk-text-body-medium-semibold ${styles.default}`}>{c.from}</span>
              <p className={`sk-text-body-medium-regular ${styles.default}`}>{c.text}</p>
            </div>
          ))}
        </div>
      ) : feedback ? (
        <div className={styles.feedback}>
          <Feedback {...feedback} />
        </div>
      ) : null}
    </section>
  );
}

/** 5 · Below full marks first: what to work on, with the feedback; full marks fold into a list. */
export function GradeBelowFullMarks({
  score,
  max,
  source,
  criteria,
  peerPending,
  replacedPeer,
  selfScore,
  feedback,
}: GradePanelProps) {
  const scored = criteria.filter((c) => !c.feedbackOnly);
  const below = scored.filter((c) => c.got < c.max);
  const full = scored.filter((c) => c.got === c.max);
  const feedbackOnly = criteria.filter((c) => c.feedbackOnly);
  return (
    <section className={styles.panel} aria-label="Grade" data-grade-style="below">
      <div className={`${styles.stack} ${styles.scoreCard}`}>
        <span className={`sk-text-headline-medium-bold ${styles.default}`}>
          {score} / {max}
        </span>
        <span className={`sk-text-body-small-regular ${styles.muted}`}>{source}</span>
        {peerPending ? (
          <span className={`sk-text-body-small-regular ${styles.muted}`}>{PEER_PENDING}</span>
        ) : null}
      </div>
      {replacedPeer ? <ReplacedAlert /> : null}
      {below.length > 0 || feedback ? (
        <div className={styles.below}>
          {below.length > 0 ? (
            <>
              <span className={`sk-text-body-small-medium ${styles.overline}`}>
                Below full marks
              </span>
              <ul className={styles.belowList}>
                {below.map((c) => {
                  const short = c.max - c.got;
                  return (
                    <li key={c.label} className={styles.row}>
                      <span className={styles.stack}>
                        <span className={`sk-text-body-large-semibold ${styles.default}`}>
                          {c.label}
                        </span>
                        <span className={`sk-text-body-small-regular ${styles.muted}`}>
                          {short} {short === 1 ? "point" : "points"} short of full marks
                        </span>
                      </span>
                      <span
                        className={`sk-text-title-medium-semibold ${styles.default} ${styles.score}`}
                      >
                        {c.got} / {c.max}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : null}
          {feedback ? (
            <div className={cn(styles.feedback, below.length > 0 && styles.feedbackRuled)}>
              <Feedback {...feedback} />
            </div>
          ) : null}
        </div>
      ) : null}
      {full.length > 0 ? (
        <div className={styles.full}>
          <span className={`sk-text-body-small-medium ${styles.overline}`}>
            Full marks · {full.length} of {scored.length} criteria
          </span>
          <ul className={styles.full}>
            {full.map((c) => (
              <li key={c.label} className={styles.row}>
                <span className={styles.fullLabel}>
                  <span className={styles.check}>
                    <Icon icon={CircleCheck} size={16} />
                  </span>
                  <span className={`sk-text-body-medium-regular ${styles.default}`}>{c.label}</span>
                </span>
                <CriterionScore criterion={c} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {feedbackOnly.map((c) => (
        <div key={c.label} className={styles.row}>
          <span className={`sk-text-body-medium-regular ${styles.default}`}>{c.label}</span>
          <CriterionScore criterion={c} />
        </div>
      ))}
      {typeof selfScore === "number" ? <SelfRow score={selfScore} max={max} /> : null}
    </section>
  );
}
