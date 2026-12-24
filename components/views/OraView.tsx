import * as React from "react";
import { Check, ChevronDown, Minus, Plus } from "lucide-react";
import { Icon } from "@/lib/icons";
import { Button } from "@/components/atoms/Button";
import { TestButton } from "@/components/atoms/TestButton";
import { Collapse } from "@/components/atoms/Collapse";
import { InlineAlert } from "@/components/atoms/InlineAlert";
import { OptionRadio } from "@/components/views/LessonBlocks";
import {
  getOra,
  SKILLUP_EXAMPLE_ORA,
  oraGrader,
  oraMaxPoints,
  oraResponse,
  ORA_DEFAULT_DUE,
  ORA_FLOW_STEPS,
  type OraAssessment,
  type OraContent,
  type OraStep,
  type ReadingOpenResponse,
} from "@/lib/content";
import { getTopic } from "@/lib/data";
import {
  useLmsStore,
  type OraAccStyle,
  type OraAvailability,
  type OraContentSource,
  type OraStaffRelease,
} from "@/lib/store";
import { cn } from "@/lib/utils";
import {
  ORA_BADGES,
  OraBadge,
  oraAccVisualState,
  oraGradeHeading,
  oraGradeVisualState,
  oraReviewsCompleted,
  oraReviewsProgress,
  oraStepDone,
  oraTemplateBadge,
  type OraBadgeSpec,
} from "./oraBadges";
import { GradeBelowFullMarks, GradeLedger, type GradePanelProps } from "./OraGradePanels";
import styles from "./OraView.module.css";

/**
 * ORA — the only topic type the learner returns to over days or weeks.
 * One pipeline, Open edX order: Your response → [Assess yourself] → [Review peers] → Your grade.
 * Open edX also lists a "Staff Grade" step, which asks nothing of the learner; here its states are
 * part of Your grade (24 Dec 2026, proposal: needs a small ORA template change). Which steps run is the Studio template (Demo menu › ORA assessment; store
 * `oraFlow`): Staff only (most SkillUp ORAs, the default), Peer + Staff (SkillUp's Final Projects),
 * Self only, and the templates SkillUp does not use (Peer only, Self → Peer, Self → Staff).
 * Grading follows Open edX: staff overrides everything; with self and peer only the peer score
 * counts (median per criterion); self counts only in Self only. No Learner Training step.
 *
 * Layout (Nelson, 16 Dec 2026; store `oraLayout`): the ACCORDION is the default. It is Open edX's
 * own ORA view, what SkillUp shows today, so it needs no extra development: numbered step rows that
 * fold open inside one container, each with its due date and status, the current step open, Your grade last. The
 * STEPPER is option B: extra development, still to be reviewed and approved.
 *
 * Completion follows Open edX: an ORA is a scored block, so it completes when its score is
 * published (openedx completion `scorable_block_completion`): after the staff grade (Staff only,
 * Peer + Staff, Self → Staff), the peer grade (Peer only, Self → Peer) or the self-assessment
 * (Self only). There is no Mark as Complete button anywhere in the journey. In Peer + Staff the
 * staff grade can come before any peer review; the peer step then counts as done ("0 of N completed").
 */
export function OraView({ topicId }: { topicId: string }) {
  // Demo controls → ORA content: a new key resets the answer boxes when the prompts change.
  const content = useLmsStore((s) => s.oraContent);
  return <OraViewInner key={content} topicId={topicId} content={content} />;
}

function OraViewInner({ topicId, content }: { topicId: string; content: OraContentSource }) {
  const topic = getTopic(topicId);
  const ora = React.useMemo(
    () => (topic ? (content === "skillup" ? SKILLUP_EXAMPLE_ORA : getOra(topic)) : null),
    [topicId, content], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const flow = useLmsStore((s) => s.oraFlow);
  const layout = useLmsStore((s) => s.oraLayout);
  const resetNotice = useLmsStore((s) => Boolean(s.oraResetNotice[topicId]));
  const availability = useLmsStore((s) => s.oraAvailability);
  const release = useLmsStore((s) => s.oraStaffRelease);
  const state = useLmsStore((s) => s.oraState[topicId]);
  const oraSubmit = useLmsStore((s) => s.oraSubmit);
  const oraSelfAssess = useLmsStore((s) => s.oraSelfAssess);
  const oraGivePeerReview = useLmsStore((s) => s.oraGivePeerReview);
  // The store's grade action: a peer grade, or the course team's (`staffOverride` true).
  const oraReceiveGrade = useLmsStore((s) => s.oraReceivePeerReview);
  const markComplete = useLmsStore((s) => s.markComplete);
  const isCompleted = useLmsStore((s) => s.completedTopics.has(topicId));
  const showToast = useLmsStore((s) => s.showToast);

  const assessments = ORA_FLOW_STEPS[flow];
  const grader = oraGrader(assessments);
  const hasSelf = assessments.includes("self");
  const hasPeer = assessments.includes("peer");
  const hasStaff = assessments.includes("staff");
  const required = ora?.requiredReviews ?? 1;

  const submitted = state?.submitted ?? false;
  const selfDone = typeof state?.selfScore === "number";
  const reviewsGiven = state?.reviewsGiven ?? 0;

  // Two ways to grade in Open edX (24 Dec 2026, to confirm which one SkillUp uses): an override
  // releases the grade at once; the normal staff form holds it until the learner's steps are done.
  const ownStepsDone = (!hasSelf || selfDone) && (!hasPeer || reviewsGiven >= required);
  const held =
    hasStaff &&
    release === "after-steps" &&
    Boolean(state?.staffOverride) &&
    typeof state?.score === "number" &&
    !ownStepsDone;

  // Self only: the learner's own score is the grade, released at once.
  const score = grader === "self" ? state?.selfScore : held ? undefined : state?.score;
  const graded = typeof score === "number";
  // A released staff grade closes every learner step (Open edX: the peer step then reads "0 of N
  // completed" and counts as done).
  const staffGraded = graded && Boolean(state?.staffOverride);
  const quotaMet = reviewsGiven >= required || staffGraded;

  // Open edX: the ORA completes when its score is published.
  React.useEffect(() => {
    if (ora && graded && !isCompleted) markComplete(topicId, { silent: true });
  }, [ora, graded, isCompleted, markComplete, topicId]);

  if (!topic || !ora) return null;

  const step: OraStep = !submitted
    ? "response"
    : staffGraded
      ? "grade"
      : hasSelf && !selfDone
        ? "self"
        : hasPeer && !quotaMet
          ? "peer"
          : "grade";

  const steps: StepItem[] = [
    { id: "response", label: "Your response", done: submitted },
    ...(hasSelf ? [{ id: "self" as const, label: "Assess yourself", done: selfDone }] : []),
    ...(hasPeer
      ? [
          {
            id: "peer" as const,
            label: `Review ${required} peer${required === 1 ? "" : "s"}`,
            done: quotaMet,
          },
        ]
      : []),
    { id: "grade", label: "Your grade", done: graded },
  ];

  /** What the learner does next, said once in the toast after each step. */
  const nextAfter = (from: OraStep): string => {
    const order: OraStep[] = steps.map((s) => s.id);
    const next = order[order.indexOf(from) + 1];
    if (next === "self") return "Now assess your own response.";
    if (next === "peer") return `Now review ${required === 1 ? "a peer" : `${required} peers`}.`;
    if (grader === "self") return "Your grade is your self-assessment.";
    if (grader === "peer") return "Your grade arrives once your peers have reviewed you.";
    if (held) return "Your grade is ready.";
    return "The course team will grade it.";
  };

  const simulateGrade = (staff: boolean, peersReviewed = false) =>
    oraReceiveGrade(topicId, demoGradeScore(ora, staff ? 1 : 2), staff, peersReviewed);

  // The form folds or unmounts when its step is done: move focus to the status line, which says
  // what happens next, instead of letting it fall to <body>.
  const focusStatus = () =>
    window.requestAnimationFrame(() => document.getElementById(`ora-status-${topicId}`)?.focus());

  const bodies: Record<OraStep, React.ReactNode> = {
    response: (
      <ResponseStep
        ora={ora}
        assessments={assessments}
        bare={layout === "accordion"}
        onSubmit={(name, answers) => {
          oraSubmit(topicId, name, answers);
          showToast(`Response submitted. ${nextAfter("response")}`);
          focusStatus();
        }}
      />
    ),
    self: (
      <SelfStep
        ora={ora}
        grader={grader}
        fileName={state?.fileName}
        onSubmit={(points, picks) => {
          oraSelfAssess(topicId, points, picks);
          showToast(`Self-assessment submitted. ${nextAfter("self")}`);
          focusStatus();
        }}
      />
    ),
    peer: (
      <PeerStep
        ora={ora}
        reviewsGiven={reviewsGiven}
        staffGrades={hasStaff}
        holdsGrade={release === "after-steps"}
        onSimulateStaffGrade={hasStaff && !held ? () => simulateGrade(true) : undefined}
        onSubmitReview={() => {
          oraGivePeerReview(topicId);
          showToast(
            reviewsGiven + 1 >= required
              ? hasStaff
                ? held
                  ? "Review submitted. Your grade is ready."
                  : "Review submitted. The course team will grade your response."
                : "Review submitted. Your grade arrives once your peers have reviewed you."
              : "Review submitted. One more to go.",
          );
          if (reviewsGiven + 1 >= required) focusStatus();
        }}
      />
    ),
    grade: graded ? (
      <GradeStep
        ora={ora}
        score={score!}
        grader={state?.staffOverride ? "staff" : grader}
        replacedPeer={Boolean(state?.staffOverride) && grader === "peer"}
        peerPending={hasPeer && hasStaff && !state?.peersReviewed}
        hasPeer={hasPeer}
        selfScore={grader !== "self" ? state?.selfScore : undefined}
        selfPicks={state?.selfPicks}
      />
    ) : (
      <WaitingStep
        grader={grader}
        required={required}
        reviewsReceived={state?.reviewsReceived ?? 0}
        withPeers={hasPeer && hasStaff}
        onSimulate={simulateGrade}
      />
    ),
  };

  // Availability as Open edX applies it: before the start nothing has happened yet; a cancelled
  // submission has no grade (zero); an ORA that closes once the learner has no step left still reads
  // complete, graded or waiting for the grade (Open edX checks that before the deadline).
  const avail: OraAvailability =
    availability === "closed" && step === "grade" ? "open" : availability;
  const notOpen = avail === "not-open";
  const cancelled = avail === "cancelled";

  // No reading material in the ORA unit: SkillUp puts the instructions in their own unit, right
  // before it (Kirti, with Rashid and Simran, 21 Dec 2026; ReadingView, `oraInstructionsFor`).
  // Proposal (21 Dec 2026, needs development): after the course team resets the ORA, Open edX
  // shows an empty ORA with no message; this says what happened until the learner submits again.
  const instructions = resetNotice ? (
    <InlineAlert
      tone="info"
      title="Your response was reset"
      description="The course team reset this assignment. Your earlier response and files were removed. You can start again."
    />
  ) : null;

  if (layout === "accordion") {
    return (
      <div className={styles.root}>
        {instructions}
        <OraAccordion
          ora={ora}
          availability={avail}
          step={notOpen ? "response" : step}
          submitted={!notOpen && submitted}
          selfDone={!notOpen && selfDone}
          selfScore={state?.selfScore}
          reviewsGiven={notOpen ? 0 : reviewsGiven}
          quotaMet={!notOpen && !cancelled && quotaMet}
          graded={!notOpen && !cancelled && graded}
          score={score}
          hasSelf={hasSelf}
          hasPeer={hasPeer}
          hasStaff={hasStaff}
          held={held}
          release={release}
          fileName={state?.fileName}
          answers={state?.answers}
          bodies={bodies}
          statusId={`ora-status-${topicId}`}
        />
      </div>
    );
  }

  // Option B: the stepper, one step at a time. The root takes focus after a submit.
  return (
    <div id={`ora-status-${topicId}`} tabIndex={-1} className={styles.root}>
      {instructions}
      <Stepper steps={steps} step={step} />
      {avail !== "open" ? <AvailabilityNotice availability={avail} /> : bodies[step]}
    </div>
  );
}

/* ---- Open edX's top messages when the ORA is not open ---- */
const AVAILABILITY_COPY: Record<
  Exclude<OraAvailability, "open">,
  { tone: "info" | "warning" | "error"; title: string; text: string }
> = {
  "not-open": {
    tone: "info",
    title: "Not available yet",
    text: "This task is not yet available. Check back to complete the assignment once this section has opened.",
  },
  closed: {
    tone: "warning",
    title: "This assignment has closed",
    text: "One or more deadlines for this assignment have passed. You will receive an incomplete grade for this assignment.",
  },
  cancelled: {
    tone: "error",
    title: "Your submission has been cancelled",
    text: "You will receive a grade of zero unless the course team resets your assessment to allow you to resubmit a response.",
  },
};

function AvailabilityNotice({ availability }: { availability: Exclude<OraAvailability, "open"> }) {
  const c = AVAILABILITY_COPY[availability];
  return <InlineAlert tone={c.tone} title={c.title} description={c.text} />;
}

/* ---- Accordion (default): Open edX's own ORA view, in the DS ---- */
type AccRow = {
  id: OraStep;
  label: string;
  status: OraBadgeSpec;
  /** Open edX shows a due date on the learner's steps (Studio default when none is set). */
  due: boolean;
  body: React.ReactNode | null;
};

function OraAccordion({
  ora,
  availability,
  step,
  submitted,
  selfDone,
  selfScore,
  reviewsGiven,
  quotaMet,
  graded,
  score,
  hasSelf,
  hasPeer,
  hasStaff,
  held,
  release,
  fileName,
  answers,
  bodies,
  statusId,
}: {
  /** Focus lands here after a submit: the status line says what happens next. */
  statusId: string;
  ora: OraContent;
  availability: OraAvailability;
  step: OraStep;
  submitted: boolean;
  selfDone: boolean;
  selfScore?: number;
  reviewsGiven: number;
  quotaMet: boolean;
  graded: boolean;
  score?: number;
  hasSelf: boolean;
  hasPeer: boolean;
  hasStaff: boolean;
  /** The course team has graded, and the grade waits for the learner's own steps. */
  held: boolean;
  release: OraStaffRelease;
  fileName?: string;
  answers?: string[];
  bodies: Record<OraStep, React.ReactNode>;
}) {
  const max = oraMaxPoints(ora);
  const open = availability === "open";
  const [expanded, setExpanded] = React.useState<Set<string>>(() => new Set([step]));
  // Finishing a step folds it and opens the next one (24 Dec 2026); the other rows keep what the
  // learner chose, and a finished step can be opened again from its header.
  const lastStep = React.useRef(step);
  React.useEffect(() => {
    const from = lastStep.current;
    if (from === step) return;
    lastStep.current = step;
    setExpanded((prev) => {
      const next = new Set(prev);
      next.delete(from);
      next.add(step);
      return next;
    });
  }, [step]);
  // The course team graded while a step is still open: open Your grade, which says so.
  React.useEffect(() => {
    if (held) setExpanded((prev) => new Set(prev).add("grade"));
  }, [held]);
  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const lockedText = (
    <p className={`sk-text-body-medium-regular ${styles.muted}`}>
      This task is not yet available. It opens once you finish the step before it.
    </p>
  );
  const closedStatus = availability === "closed" ? ORA_BADGES.closed : null;
  const cancelledStatus = availability === "cancelled" ? ORA_BADGES.cancelled : null;
  const unavailable = ORA_BADGES.notAvailable;
  const inProgress = ORA_BADGES.inProgress;
  const complete = ORA_BADGES.complete;

  const rows: AccRow[] = [
    {
      id: "response",
      label: "Your response",
      status:
        cancelledStatus ??
        (submitted
          ? complete
          : (closedStatus ?? (availability === "not-open" ? unavailable : inProgress))),
      due: true,
      body: !open ? null : submitted ? (
        <SubmittedSummary ora={ora} fileName={fileName} answers={answers} />
      ) : (
        bodies.response
      ),
    },
    ...(hasSelf
      ? [
          {
            id: "self" as const,
            label: "Assess your response",
            status: selfDone
              ? complete
              : !open
                ? (cancelledStatus ?? closedStatus ?? unavailable)
                : step === "self"
                  ? inProgress
                  : unavailable,
            due: true,
            body: !open ? null : selfDone ? (
              <p className={`sk-text-body-medium-regular ${styles.muted}`}>
                You assessed your response: {selfScore} out of {max}.
              </p>
            ) : step === "self" ? (
              bodies.self
            ) : (
              lockedText
            ),
          },
        ]
      : []),
    ...(hasPeer
      ? [
          {
            id: "peer" as const,
            label: "Assess peers",
            status: quotaMet
              ? oraReviewsCompleted(reviewsGiven, ora.requiredReviews)
              : !open
                ? (cancelledStatus ?? closedStatus ?? unavailable)
                : step === "peer"
                  ? oraReviewsProgress(reviewsGiven, ora.requiredReviews)
                  : unavailable,
            due: true,
            body: !open ? null : quotaMet ? (
              <p className={`sk-text-body-medium-regular ${styles.muted}`}>
                You have completed all the required peer assessments for this assignment.
              </p>
            ) : step === "peer" ? (
              bodies.peer
            ) : (
              lockedText
            ),
          },
        ]
      : []),
  ];

  const message = !open
    ? null
    : graded
      ? "You have completed this assignment. Review your grade and your assessment details."
      : step === "grade"
        ? "You have completed your steps in the assignment. Your grade will be available when the assessments of your response are complete."
        : submitted
          ? "Your response is submitted. Complete the next step below."
          : "This assignment has several steps. In the first step, you provide a response to the prompts. The other steps appear below.";

  // With a staff grade, Your grade also says what is missing while the learner still has steps.
  const gradePending = hasStaff && open && submitted && step !== "grade";
  const gradeOpens = open && (step === "grade" || gradePending);

  // Test explorations (21 Dec 2026): the same rows and states, drawn seven ways.
  const accStyle = useLmsStore((st) => st.oraAccStyle);
  const doneCount = rows.filter((r) => oraStepDone(r.status)).length;
  const pct = rows.length ? Math.round((doneCount / rows.length) * 100) : 0;
  const stateOf = (r: AccRow): "done" | "active" | "locked" | "idle" =>
    oraStepDone(r.status)
      ? "done"
      : r.status === ORA_BADGES.notAvailable
        ? "locked"
        : r.id === step
          ? "active"
          : "idle";

  const gradeHeading = oraGradeHeading({
    submitted,
    stepsDone: step === "grade",
    cancelled: availability === "cancelled",
    score: graded ? score! : null,
    max,
    waitingFor: hasStaff ? "staff grade" : "assessments",
  });

  return (
    <section className={styles.acc} data-acc-style={accStyle} aria-label="Open response assessment">
      <div className={styles.accStatus}>
        {accStyle === "progress" ? (
          <div className={styles.accProgress}>
            <span className={`sk-text-body-medium-semibold ${styles.default}`}>
              {doneCount} of {rows.length} steps complete
            </span>
            <span className={`sk-text-body-small-regular ${styles.subtle}`}>{pct}%</span>
            <span
              className={styles.accProgressTrack}
              role="progressbar"
              aria-label="Steps complete"
              aria-valuemin={0}
              aria-valuemax={rows.length}
              aria-valuenow={doneCount}
            >
              <span
                className={cn(styles.accProgressFill, pct === 100 && styles.accProgressFillDone)}
                style={{ width: `${pct}%` }}
              />
            </span>
          </div>
        ) : (
          <span className={`sk-text-label-small-medium ${styles.eyebrow}`}>Status</span>
        )}
        {open ? (
          <p
            id={statusId}
            tabIndex={-1}
            className={`sk-text-body-medium-regular ${styles.default}`}
          >
            {message}
          </p>
        ) : (
          <AvailabilityNotice availability={availability as Exclude<OraAvailability, "open">} />
        )}
      </div>

      <ol className={styles.accList}>
        {rows.map((r, i) => {
          const isOpen = r.body !== null && expanded.has(r.id);
          const panelId = `ora-step-${r.id}`;
          return (
            <li
              key={r.id}
              data-state={stateOf(r)}
              data-ora-state={oraAccVisualState(r.status, r.id === step ? "active" : "idle")}
              data-open={isOpen || undefined}
              className={cn(styles.accItem, oraStepDone(r.status) && styles.accItemDone)}
            >
              <AccHeader
                accStyle={accStyle}
                total={rows.length}
                state={stateOf(r)}
                n={i + 1}
                label={r.label}
                due={r.due}
                status={r.status}
                expandable={r.body !== null}
                open={isOpen}
                controls={panelId}
                onToggle={() => toggle(r.id)}
              />
              {r.body !== null ? (
                <Collapse open={isOpen} id={panelId}>
                  <div className={styles.accBody}>{r.body}</div>
                </Collapse>
              ) : null}
            </li>
          );
        })}

        <li
          data-state={graded ? "done" : "idle"}
          data-ora-state={oraGradeVisualState({
            graded,
            cancelled: availability === "cancelled",
            waiting: open && step === "grade",
          })}
          data-grade
          className={cn(styles.accItem, graded && styles.accItemDone)}
        >
          <AccHeader
            accStyle={accStyle}
            label={gradeHeading.label}
            status={gradeHeading.badge}
            expandable={gradeOpens}
            open={gradeOpens && expanded.has("grade")}
            controls="ora-step-grade"
            onToggle={() => toggle("grade")}
          />
          {gradeOpens ? (
            <Collapse open={expanded.has("grade")} id="ora-step-grade">
              <div className={styles.accBody}>
                {gradePending ? (
                  <p className={`sk-text-body-medium-regular ${styles.muted}`}>
                    {/* An override releases the grade before the peer reviews; a self-assessment
                        comes first. Held: the course team has graded, a step is still open. */}
                    {held
                      ? "The course team has graded your response. Complete the steps above to see your grade."
                      : step === "peer" && release === "override"
                        ? "You will see your grade here once the course team has assessed your response."
                        : "Complete the steps above to see your grade."}
                  </p>
                ) : (
                  bodies.grade
                )}
              </div>
            </Collapse>
          ) : null}
        </li>
      </ol>
    </section>
  );
}

function AccHeader({
  accStyle = "baseline",
  total,
  state,
  n,
  label,
  due,
  status,
  expandable,
  open,
  controls,
  onToggle,
}: {
  accStyle?: OraAccStyle;
  total?: number;
  state?: "done" | "active" | "locked" | "idle";
  n?: number;
  label: string;
  due?: boolean;
  status?: AccRow["status"];
  expandable: boolean;
  open: boolean;
  controls: string;
  onToggle: () => void;
}) {
  const numbered = typeof n === "number";
  const swiss = accStyle === "swiss";
  // Receding: a done step folds to one quiet line; the focused step gets an eyebrow.
  const recede = accStyle === "receding" && state === "done" && !open;
  const eyebrow =
    accStyle === "spine" && numbered
      ? `Step ${n}${due ? ` · Due ${ORA_DEFAULT_DUE}` : ""}`
      : accStyle === "receding" && numbered && !recede && (open || state === "active")
        ? `Step ${n}`
        : null;
  const subline =
    accStyle === "progress" && numbered
      ? `Step ${n} of ${total}${due ? ` · Due ${ORA_DEFAULT_DUE}` : ""}`
      : (accStyle === "rail" || swiss) && due
        ? `Due ${ORA_DEFAULT_DUE}`
        : null;
  const inlineDue = due && accStyle !== "spine" && !subline && !recede;
  const showChevron = !swiss;
  const lead = accStyle === "baseline" || accStyle === "spine" || accStyle === "progress";
  const inner = (
    <>
      {showChevron && lead && accStyle === "baseline" ? (
        <span
          className={cn(
            styles.accChevron,
            !expandable && styles.accChevronOff,
            open && styles.accChevronOpen,
          )}
          aria-hidden
        >
          <Icon icon={ChevronDown} size={18} />
        </span>
      ) : null}
      {numbered && accStyle === "baseline" ? (
        <span className={`sk-text-body-medium-semibold ${styles.accNum}`}>{n}</span>
      ) : null}
      {numbered && (accStyle === "rail" || accStyle === "elevated") ? (
        <span className={`sk-text-body-small-semibold ${styles.accNode}`} aria-hidden>
          {state === "done" && accStyle === "rail" ? <Icon icon={Check} size={14} /> : n}
        </span>
      ) : null}
      {numbered && swiss ? (
        <span className={styles.accIndex} aria-hidden>
          {String(n).padStart(2, "0")}
        </span>
      ) : null}
      {recede ? <span className={styles.accDot} aria-hidden /> : null}
      <span className={styles.accTitle}>
        {eyebrow ? (
          <span className={`sk-text-label-small-medium ${styles.accEyebrow}`}>{eyebrow}</span>
        ) : null}
        <span
          className={cn(
            recede ? "sk-text-body-medium-regular" : "sk-text-body-large-semibold",
            recede ? styles.subtle : styles.default,
          )}
        >
          {recede && numbered ? `${n}. ${label}` : label}
        </span>
        {inlineDue ? (
          <span className={`sk-text-body-small-regular ${styles.subtle}`}>
            due {ORA_DEFAULT_DUE}
          </span>
        ) : null}
        {subline ? (
          <span className={`sk-text-body-small-regular ${styles.subtle} ${styles.accSubline}`}>
            {subline}
          </span>
        ) : null}
      </span>
      {status ? <OraBadge badge={status} className={styles.accBadge} /> : null}
      {showChevron && accStyle !== "baseline" ? (
        <span
          className={cn(
            styles.accChevron,
            !expandable && styles.accChevronOff,
            open && styles.accChevronOpen,
          )}
          aria-hidden
        >
          <Icon icon={ChevronDown} size={18} />
        </span>
      ) : null}
      {swiss ? (
        <span className={cn(styles.accGlyph, !expandable && styles.accChevronOff)} aria-hidden>
          <Icon icon={open ? Minus : Plus} size={18} />
        </span>
      ) : null}
    </>
  );
  return expandable ? (
    <button
      type="button"
      className={styles.accHead}
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
    >
      {inner}
    </button>
  ) : (
    <div className={styles.accHead}>{inner}</div>
  );
}

/** A submitted response, read only: Open edX shows it again under Your response. */
function SubmittedSummary({
  ora,
  fileName,
  answers,
}: {
  ora: OraContent;
  fileName?: string;
  answers?: string[];
}) {
  const { prompts } = oraResponse(ora);
  return (
    <div className={styles.summary}>
      <p className={`sk-text-body-medium-regular ${styles.muted}`}>
        Your response is submitted and can no longer be edited.
      </p>
      <ul className={styles.summaryList}>
        {prompts.map((p, i) => (
          <li key={p.title} className={styles.summaryRow}>
            <span className={`sk-text-body-small-medium ${styles.eyebrow}`}>{p.title}</span>
            <span className={`sk-text-body-medium-regular ${styles.default}`}>{p.text}</span>
            {answers?.[i] ? (
              <p className={`sk-text-body-medium-regular ${styles.answerText}`}>{answers[i]}</p>
            ) : null}
          </li>
        ))}
      </ul>
      {fileName ? <SubmissionRow name={fileName} caption="Uploaded file" /> : null}
    </div>
  );
}

/* ---- Stepper: where am I, and what unlocks next ---- */
type StepItem = { id: OraStep; label: string; done: boolean };

function Stepper({ steps, step }: { steps: StepItem[]; step: OraStep }) {
  return (
    // DS LMS/ICP/Topics/ORA-Stepper v1.2 (node 20328:3534): a single
    // horizontal segmented pill split by vertical dividers. Completed = success
    // check and label on bg/page, current = brand on bg/primary-soft,
    // upcoming = bg/faint. 26px circles; numbers body-medium/Bold (semibold
    // until .sk-text-body-medium-bold exists, CT-22). Below sm it is
    // Size=Compact: the current step keeps its label and takes the free width,
    // every other step shows only its circle.
    <ol className={styles.stepper} data-steps={steps.length}>
      {steps.map((s, i) => {
        const isCurrent = s.id === step;
        return (
          <li
            key={s.id}
            className={cn(
              styles.step,
              isCurrent ? styles.stepCurrent : styles.stepOther,
              i > 0 && styles.stepRuled,
              isCurrent ? styles.stepCurrentBg : s.done ? styles.stepDoneBg : styles.stepTodoBg,
            )}
          >
            <span
              className={cn(
                styles.stepMark,
                s.done
                  ? styles.stepMarkDone
                  : isCurrent
                    ? styles.stepMarkCurrent
                    : styles.stepMarkTodo,
              )}
            >
              {s.done ? (
                <Icon icon={Check} size={16} />
              ) : (
                <span className="sk-text-body-medium-semibold">{i + 1}</span>
              )}
            </span>
            <span
              className={cn(
                styles.stepLabel,
                !isCurrent && styles.stepLabelCompact,
                s.done
                  ? cn("sk-text-body-medium-semibold", styles.success)
                  : isCurrent
                    ? cn("sk-text-body-medium-semibold", styles.primary)
                    : cn("sk-text-body-medium-medium", styles.subtle),
              )}
            >
              {s.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Rubric({ ora }: { ora: OraContent }) {
  return (
    <div className={styles.rubric}>
      <span className={`sk-text-label-small-medium ${styles.subtle}`}>
        Rubric · {oraMaxPoints(ora)} points
      </span>
      <ul className={styles.rubricList}>
        {ora.criteria.map((c) => (
          <li key={c.id} className={styles.rubricRow}>
            <span className={`sk-text-body-medium-regular ${styles.muted}`}>{c.label}</span>
            <span className={`sk-text-body-medium-medium ${styles.rubricPoints}`}>
              {c.options.length ? `${c.maxPoints} pts` : "Feedback only"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---- Step 1 · Your response ---- */
/** The badge, the heads-up and the Submit Gate line for each template, said before the learner submits. */
function responseCopy(ora: OraContent, assessments: OraAssessment[]) {
  const n = ora.requiredReviews;
  const peers = n === 1 ? "a peer" : `${n} peers`;
  const key = assessments.join("-");
  switch (key) {
    case "peer":
      return {
        badge: "Peer-graded project",
        title: `You will also review ${peers}`,
        description:
          "Your grade is released once you've reviewed your peers and they have reviewed you.",
        gate: "Your submission goes to your peers for review.",
      };
    case "peer-staff":
      return {
        badge: "Graded by the course team",
        title: `You will also review ${peers}`,
        description:
          "The course team grades your response; their grade is final. Reviewing your peers is part of the assignment, and it never holds up your grade.",
        gate: "Next, you review your peers, and the course team grades your response.",
      };
    case "self":
      return {
        badge: "Self-assessed project",
        title: "You grade this response yourself",
        description:
          "After you submit, you score your own work on the rubric. That score is your grade.",
        gate: "Next, you assess your own work on the rubric.",
      };
    case "self-peer":
      return {
        badge: "Peer-graded project",
        title: `After you submit: assess yourself, then review ${peers}`,
        description:
          "Your grade comes from your peers' review. Your self-assessment is for your own reflection and does not count toward the grade.",
        gate: "Next, you assess your own work, then your submission goes to your peers for review.",
      };
    case "self-staff":
      return {
        badge: "Graded by the course team",
        title: "You assess yourself, then your mentor grades",
        description:
          "After you submit, you score your own work on the rubric. A member of the course team then grades it; their score is your grade.",
        gate: "Next, you assess your own work, then it goes to the course team for grading.",
      };
    default:
      return {
        badge: "Graded by the course team",
        title: "Your mentor grades this response",
        description:
          "A member of the course team assesses your work on the rubric. Your grade is released once they have.",
        gate: "Your submission goes to the course team for grading.",
      };
  }
}

function ResponseStep({
  ora,
  assessments,
  bare = false,
  onSubmit,
}: {
  ora: OraContent;
  assessments: OraAssessment[];
  /** Inside the accordion row: no card of its own. */
  bare?: boolean;
  onSubmit: (fileName: string, answers: string[]) => void;
}) {
  const copy = responseCopy(ora, assessments);
  const { prompts, textResponse, fileUpload } = oraResponse(ora);
  const [answers, setAnswers] = React.useState<string[]>(() => prompts.map(() => ""));
  const [saved, setSaved] = React.useState<"idle" | "saving" | "saved">("idle");
  const [file, setFile] = React.useState<string | null>(null);
  const [description, setDescription] = React.useState("");
  const [confirming, setConfirming] = React.useState(false);
  const uid = React.useId();
  const missingId = `${uid}-missing`;
  // Focus follows the Submit Gate in and out, so a keyboard or screen reader user never lands on
  // <body> when the Submit button is swapped for the gate (and back).
  const gateTitleRef = React.useRef<HTMLSpanElement>(null);
  const submitRef = React.useRef<HTMLButtonElement>(null);
  const wasConfirming = React.useRef(false);
  React.useEffect(() => {
    if (confirming) gateTitleRef.current?.focus();
    else if (wasConfirming.current) submitRef.current?.focus();
    wasConfirming.current = confirming;
  }, [confirming]);

  // Open edX saves the draft as the learner types ("Draft saved").
  React.useEffect(() => {
    if (saved !== "saving") return;
    const t = window.setTimeout(() => setSaved("saved"), 700);
    return () => window.clearTimeout(t);
  }, [saved, answers]);

  const textOk = textResponse !== "required" || answers.every((a) => a.trim().length > 0);
  const fileOk =
    fileUpload === "required"
      ? Boolean(file) && description.trim().length > 0
      : !file || description.trim().length > 0;
  const anyContent = answers.some((a) => a.trim().length > 0) || Boolean(file);
  const ready = textOk && fileOk && anyContent;
  const missing = !textOk
    ? "Answer every prompt to continue."
    : !fileOk
      ? file
        ? "Add a description of the file to continue."
        : "Upload a file to continue."
      : !anyContent
        ? "Answer a prompt or upload a file to continue."
        : null;

  return (
    <section className={bare ? styles.bare : styles.card}>
      <div className={styles.badges}>
        <OraBadge badge={oraTemplateBadge(copy.badge)} />
      </div>

      <p className={`sk-text-body-large-regular ${styles.muted}`}>{ora.brief}</p>

      <InlineAlert tone="info" title={copy.title} description={copy.description} />

      {/* One answer box per prompt (SkillUp's Final Projects have 4 to 21). */}
      <ol className={styles.prompts}>
        {prompts.map((p, i) => (
          <li key={p.title} className={styles.prompt}>
            <div className={styles.promptText}>
              <span className={`sk-text-body-small-medium ${styles.eyebrow}`}>{p.title}</span>
              <p
                id={`${uid}-prompt-${i}`}
                className={`sk-text-body-medium-regular ${styles.default}`}
              >
                {p.text}
              </p>
            </div>
            {textResponse !== "none" ? (
              <label className={styles.field}>
                <span className={`sk-text-body-small-medium ${styles.default}`}>
                  Your response ({textResponse === "required" ? "required" : "optional"})
                </span>
                {/* The visible label is the same on every prompt, so the name carries the prompt
                    number and the description reads the prompt itself. */}
                <textarea
                  value={answers[i]}
                  disabled={confirming}
                  rows={4}
                  aria-label={`${p.title}: your response (${textResponse === "required" ? "required" : "optional"})`}
                  aria-describedby={`${uid}-prompt-${i}`}
                  required={textResponse === "required"}
                  onChange={(e) => {
                    const v = e.target.value;
                    setAnswers((a) => a.map((x, j) => (j === i ? v : x)));
                    setSaved("saving");
                  }}
                  className={`sk-text-body-medium-regular ${styles.descriptionInput} ${styles.answer}`}
                />
              </label>
            ) : null}
          </li>
        ))}
      </ol>

      {textResponse !== "none" ? (
        <p className={`sk-text-body-small-regular ${styles.subtle}`} aria-live="polite">
          {saved === "saving"
            ? "Saving draft…"
            : saved === "saved"
              ? "Draft saved"
              : "Your work saves as you type."}
        </p>
      ) : null}

      {fileUpload !== "none" ? (
        <div className={styles.field}>
          <span className={`sk-text-body-small-medium ${styles.default}`}>
            File upload ({fileUpload === "required" ? "required" : "optional"})
          </span>
          {file ? (
            <div className={styles.upload}>
              {/* DS LMS / ORA · Upload State=Uploaded (20328:3584): file row p 8/12,
                  no icon, meta gap 2, trailing Replace. */}
              <div className={styles.uploadedFile}>
                <div className={styles.uploadedFileText}>
                  {/* DS body-medium/Bold — semibold until .sk-text-body-medium-bold exists (CT-22). */}
                  <span className={`sk-text-body-medium-semibold ${styles.uploadedFileName}`}>
                    {file}
                  </span>
                  <span className={`sk-text-body-small-regular ${styles.subtle}`}>
                    2.4 MB · uploaded
                  </span>
                </div>
                {/* Hidden while the Submit Gate is open: files can't be replaced once confirming. */}
                {!confirming ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    className={styles.replace}
                    aria-label={`Remove ${file}`}
                    onClick={() => {
                      setFile(null);
                      setDescription("");
                    }}
                  >
                    Remove
                  </Button>
                ) : null}
              </div>
              <label className={styles.field}>
                <span className={`sk-text-body-small-medium ${styles.eyebrow}`}>
                  Description (required for each file)
                </span>
                <input
                  value={description}
                  disabled={confirming}
                  required
                  aria-describedby={missing && file ? missingId : undefined}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Final project, all exercises"
                  className={`sk-text-body-medium-regular ${styles.descriptionInput}`}
                />
              </label>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setFile("Final_project.pdf")}
              className={styles.dropzone}
            >
              {/* DS State=Empty (20328:3584): no icon; prompt body-medium/Bold
                  (semibold until .sk-text-body-medium-bold exists, CT-22). */}
              <span className={`sk-text-body-medium-semibold ${styles.primary}`}>
                Drag &amp; drop or browse files
              </span>
              <span className={`sk-text-body-small-regular ${styles.subtle}`}>
                Supported file types: {ora.acceptedTypes.join(" ")}
              </span>
            </button>
          )}
        </div>
      ) : null}

      {confirming ? (
        // DS LMS / ORA · Submit Gate (20344:3359): p16, gap 8, r10, warning
        // fill + stroke, IRREVERSIBLE tag. Tag and title are Bold in the DS —
        // semibold until .sk-text-body-small-bold / .sk-text-body-large-bold exist (CT-22).
        // It rises into the place of the Submit button (short4, entrance only).
        <div
          role="group"
          aria-labelledby={`${uid}-gate-title`}
          className={`sk-animate-rise sk-enter-only ${styles.gate}`}
        >
          <span className={`sk-text-body-small-semibold ${styles.gateTag}`}>IRREVERSIBLE</span>
          <span
            id={`${uid}-gate-title`}
            ref={gateTitleRef}
            tabIndex={-1}
            className={`sk-text-body-large-semibold ${styles.warning}`}
          >
            Submit your response?
          </span>
          <p className={`sk-text-body-medium-regular ${styles.warning}`}>
            After you submit, you cannot edit your response or your files. {copy.gate}
          </p>
          <div className={styles.gateActions}>
            <Button variant="primary" size="md" onClick={() => onSubmit(file ?? "", answers)}>
              Yes, submit
            </Button>
            <Button variant="secondary" size="md" onClick={() => setConfirming(false)}>
              Keep editing
            </Button>
          </div>
        </div>
      ) : (
        <div className={styles.submitRow}>
          <Button
            ref={submitRef}
            variant="primary"
            size="lg"
            disabled={!ready}
            onClick={() => setConfirming(true)}
          >
            Submit your response
          </Button>
          {/* Always say what is missing while Submit is unavailable: a disabled button cannot
              explain itself. */}
          {missing ? (
            <span id={missingId} className={`sk-text-body-small-regular ${styles.subtle}`}>
              {missing}
            </span>
          ) : null}
        </div>
      )}

      {textResponse !== "none" ? (
        <div className={styles.demo}>
          <TestButton
            disabled={confirming}
            onClick={() => {
              setAnswers(prompts.map((_, i) => `Sample answer to prompt ${i + 1}.`));
              setSaved("saving");
            }}
          >
            Fill sample answers
          </TestButton>
        </div>
      ) : null}
    </section>
  );
}

/* ---- Rubric form: shared by Assess yourself and Review a peer ---- */
function RubricForm({
  ora,
  commentRequired,
  commentPlaceholder,
  submitLabel,
  onSubmit,
}: {
  ora: OraContent;
  commentRequired: boolean;
  commentPlaceholder: string;
  submitLabel: string;
  onSubmit: (points: number, picks: Record<string, number>) => void;
}) {
  const [scores, setScores] = React.useState<Record<string, number>>({});
  const [comment, setComment] = React.useState("");
  // Feedback-only criteria (no options) take no score, so they never block the form.
  const scorable = ora.criteria.filter((c) => c.options.length > 0);
  const scored = scorable.filter((c) => typeof scores[c.id] === "number").length;
  const allScored = scored === scorable.length;
  const ready = allScored && (!commentRequired || comment.trim().length > 0);

  return (
    <>
      <span className={`sk-text-label-small-medium ${styles.primary}`}>
        Score against the rubric
      </span>

      <div className={styles.criteria}>
        {ora.criteria.map((c) => (
          // DS LMS / ORA · Rubric Criterion (20328:3563): p12, gap 8, r10, border/subtle, title
          // inside the box (body-medium/Bold — semibold until .sk-text-body-medium-bold exists,
          // CT-22). Options are Quiz · Option Rows; Scored = State=Selected (bg/primary-soft,
          // checked radio). The floated legend is laid out inside the fieldset, not on its border.
          <fieldset key={c.id} className={styles.criterion}>
            <legend className={`sk-text-body-medium-semibold ${styles.criterionTitle}`}>
              {c.label}
            </legend>
            {!c.options.length ? (
              <span className={`sk-text-body-small-regular ${styles.subtle}`}>
                Feedback only: no score. Add your comments in the feedback box below.
              </span>
            ) : null}
            {c.options.map((o) => {
              const selected = scores[c.id] === o.points;
              return (
                <button
                  key={o.points}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setScores((s) => ({ ...s, [c.id]: o.points }))}
                  className={cn(
                    "sk-text-body-medium-regular",
                    styles.option,
                    selected ? styles.optionSelected : styles.optionIdle,
                  )}
                >
                  <OptionRadio checked={selected} />
                  {/* The DS row has no points chip: the points ride in the label. */}
                  <span className={styles.optionLabel}>
                    {o.label} · {o.points} pts
                  </span>
                </button>
              );
            })}
          </fieldset>
        ))}
      </div>

      <label className={styles.field}>
        <span className={`sk-text-label-small-medium ${styles.subtle}`}>
          {ora.overallCommentPrompt} {commentRequired ? "(required)" : "(optional)"}
        </span>
        <textarea
          rows={3}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder={commentPlaceholder}
          className={`sk-text-body-medium-regular ${styles.responseInput}`}
        />
      </label>

      <div className={styles.submitRow}>
        <Button
          variant="primary"
          size="md"
          disabled={!ready}
          onClick={() =>
            onSubmit(
              ora.criteria.reduce((sum, c) => sum + (scores[c.id] ?? 0), 0),
              scores,
            )
          }
        >
          {submitLabel}
        </Button>
        <span className={`sk-text-body-small-regular ${styles.subtle}`}>
          {allScored && commentRequired && !comment.trim()
            ? "Add your feedback to continue."
            : `${scored} of ${scorable.length} criteria scored`}
        </span>
      </div>
    </>
  );
}

/** The learner's own file or another learner's, as a read-only row with Open. */
function SubmissionRow({ name, caption }: { name: string; caption: string }) {
  return (
    <div className={styles.submission}>
      <div className={styles.uploadedFileText}>
        <span className={`sk-text-body-medium-semibold ${styles.uploadedFileName}`}>{name}</span>
        <span className={`sk-text-body-small-regular ${styles.subtle}`}>{caption}</span>
      </div>
      <Button variant="secondary" size="sm" className={styles.replace} aria-label={`Open ${name}`}>
        Open
      </Button>
    </div>
  );
}

/* ---- Step · Assess yourself ---- */
function SelfStep({
  ora,
  grader,
  fileName,
  onSubmit,
}: {
  ora: OraContent;
  grader: OraAssessment;
  fileName?: string;
  onSubmit: (points: number, picks: Record<string, number>) => void;
}) {
  return (
    <section className={styles.card}>
      <span className={`sk-text-label-small-medium ${styles.primary}`}>
        Assess your own response
      </span>
      <SubmissionRow name={fileName ?? "Your submission"} caption="Your submitted response" />

      <InlineAlert
        tone="info"
        title={
          grader === "self" ? "This score is your grade" : "This does not count toward your grade"
        }
        description={
          grader === "self"
            ? "Score your work honestly on each criterion. Once you submit, the score is final."
            : grader === "peer"
              ? "Scoring your own work first helps you review others fairly. Your grade comes from your peers."
              : "Scoring your own work first helps you see it as your mentor will. Your grade comes from the course team."
        }
      />

      <RubricForm
        ora={ora}
        commentRequired={false}
        commentPlaceholder="What would you change if you did it again?"
        submitLabel="Submit self-assessment"
        onSubmit={onSubmit}
      />
    </section>
  );
}

/* ---- Step · Review a peer (includes the empty state) ---- */
function PeerStep({
  ora,
  reviewsGiven,
  onSubmitReview,
  staffGrades,
  holdsGrade,
  onSimulateStaffGrade,
}: {
  ora: OraContent;
  reviewsGiven: number;
  onSubmitReview: () => void;
  /** Peer + Staff: the grade comes from the course team. */
  staffGrades: boolean;
  /** The normal staff form: the grade waits for these reviews. An override does not. */
  holdsGrade: boolean;
  /** Peer + Staff: the course team can grade before any peer review (Open edX). */
  onSimulateStaffGrade?: () => void;
}) {
  // The empty state is the most common one in a small cohort and the most often forgotten:
  // it must not look like a failure.
  const [hasPeer, setHasPeer] = React.useState(false);

  if (!hasPeer) {
    return (
      <section className={styles.card}>
        {/* DS LMS / ORA · Waiting Panel Kind=No peers yet (20328:3591): p24, gap 6, r10, no
            icon; title body-large/Bold (semibold until .sk-text-body-large-bold exists, CT-22). */}
        <div className={styles.noPeers}>
          <span className={`sk-text-body-large-semibold ${styles.default}`}>
            No submissions to review yet
          </span>
          <p className={`sk-text-body-medium-regular ${styles.noPeersText}`}>
            Nobody in your cohort has submitted work that needs reviewing right now. Check back
            later.
          </p>
        </div>

        <InlineAlert
          tone="success"
          title="Your submission is safe"
          description={
            staffGrades
              ? holdsGrade
                ? "Your response is in. The course team grades it. You will see your grade after you finish this step."
                : "Your response is in. The course team grades it; peer reviews do not hold up your grade."
              : "Your response is in. Next, your peers review it."
          }
        />

        <div className={styles.demo}>
          <TestButton onClick={() => setHasPeer(true)}>
            Simulate a submission to review
          </TestButton>
          {onSimulateStaffGrade ? (
            <TestButton onClick={onSimulateStaffGrade}>
              Simulate staff grade
            </TestButton>
          ) : null}
        </div>
      </section>
    );
  }

  return (
    <section className={styles.card}>
      <div className={styles.reviewHead}>
        <span className={`sk-text-label-small-medium ${styles.primary}`}>
          {/* "Review 1 of 1" is noise: the count shows only when there are several. */}
          {ora.requiredReviews > 1
            ? `Review ${reviewsGiven + 1} of ${ora.requiredReviews}`
            : "Review a peer's submission"}
        </span>
        <span className={`sk-text-body-small-regular ${styles.subtle}`}>Anonymous peer</span>
      </div>

      <SubmissionRow
        name="Control_plan_submission.pdf"
        caption="“Control plan for the invoicing process”"
      />

      <RubricForm
        key={reviewsGiven}
        ora={ora}
        commentRequired
        commentPlaceholder="Share one specific thing that worked well, and one to change…"
        submitLabel="Submit review"
        onSubmit={() => onSubmitReview()}
      />
    </section>
  );
}

/* ---- Waiting: everything done, now it depends on other people ---- */
function WaitingStep({
  grader,
  required,
  reviewsReceived,
  withPeers,
  onSimulate,
}: {
  grader: OraAssessment;
  required: number;
  reviewsReceived: number;
  /** Peer + Staff: the grade can come with or without the peer reviews. */
  withPeers: boolean;
  onSimulate: (staff: boolean, peersReviewed?: boolean) => void;
}) {
  const peer = grader === "peer";
  return (
    <section className={styles.card}>
      {/* DS LMS / ORA · Waiting Panel Kind=Awaiting grade (20328:3591): p24, gap 6, r10, no
          icon; title body-large/Bold (semibold until .sk-text-body-large-bold exists, CT-22). */}
      <div className={styles.waiting}>
        <span className={`sk-text-body-large-semibold ${styles.primary}`}>
          {peer ? "Waiting for peer assessment" : "Waiting for the course team"}
        </span>
        <span className={`sk-text-body-medium-regular ${styles.primary}`}>
          {peer
            ? `${reviewsReceived} of ${required} peer${required === 1 ? " has" : "s have"} reviewed your work`
            : "Check back later. You will see your grade here once the course team has assessed your response."}
        </span>
      </div>

      <InlineAlert
        tone="success"
        title="Your part is done"
        description={
          peer
            ? "Response submitted and peer review given. You'll get a notification when your grade is released."
            : "There is nothing else you need to do in this assignment."
        }
      />

      {/* Flexible peer grading lowers the requirement to 30% of the required reviews (minimum
          1) after 7 days, so it only helps when more than one review is required. */}
      {peer && required > 1 ? (
        <p className={`sk-text-body-small-regular ${styles.subtle}`}>
          If peers are slow, the course can lower the number of reviews you need after 7 days, so
          your grade is not held up indefinitely.
        </p>
      ) : null}

      <div className={styles.demo}>
        {peer ? (
          <>
            <TestButton onClick={() => onSimulate(false)}>
              Simulate peer grade
            </TestButton>
            <TestButton onClick={() => onSimulate(true)}>
              Simulate staff override
            </TestButton>
          </>
        ) : (
          <>
            <TestButton onClick={() => onSimulate(true)}>
              Simulate staff grade
            </TestButton>
            {withPeers ? (
              <TestButton onClick={() => onSimulate(true, true)}>
                Simulate staff grade and peer reviews
              </TestButton>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}

/* ---- Step · Your grade ---- */
const GRADED_BY: Record<OraAssessment, string> = {
  staff: "graded by the course team",
  peer: "peer-assessed",
  self: "self-assessed",
};

const BREAKDOWN_LABEL: Record<OraAssessment, string> = {
  peer: "Breakdown · median score per criterion",
  self: "Breakdown · your score per criterion",
  staff: "Breakdown · score per criterion",
};

/** "Staff grade", "Staff grade and peer median", "Staff grade, peer median and your self-assessment". */
function joinAssessors(names: string[]): string {
  const [first, ...rest] = names;
  const lower = rest.map((n) => n.charAt(0).toLowerCase() + n.slice(1));
  const last = lower.pop();
  return last ? `${[first, ...lower].join(", ")} and ${last}` : first;
}

function GradeStep({
  ora,
  score,
  grader,
  replacedPeer,
  peerPending = false,
  hasPeer,
  selfScore,
  selfPicks,
}: {
  ora: OraContent;
  score: number;
  /** Peer + Staff: each criterion also shows the peer median, still waiting (Open edX). */
  peerPending?: boolean;
  /** Peers assess this ORA, whether or not their score counts. */
  hasPeer: boolean;
  /** Who set this grade. */
  grader: OraAssessment;
  /** The course team overrode a peer grade. */
  replacedPeer: boolean;
  /** The learner's self-assessment, shown for reference when it does not count. */
  selfScore?: number;
  /** The points the learner chose per criterion: they are the breakdown in Self only. */
  selfPicks?: Record<string, number>;
}) {
  const max = oraMaxPoints(ora);
  const pct = Math.round((score / max) * 100);
  const gradeStyle = useLmsStore((st) => st.oraGradeStyle);
  // Per-criterion breakdown (demo values): a peer grade is the median of the peers' scores.
  // Each row is a real rubric option, so the rows always add up to the total.
  // Self only: the rows are the options the learner chose, as Open edX shows them.
  const chosen = ora.criteria.map((c) => selfPicks?.[c.id] ?? 0);
  const chosenAddUp = chosen.reduce((sum, points) => sum + points, 0) === score;
  const picks = grader === "self" && chosenAddUp ? chosen : demoBreakdown(ora, score);
  // Every assessor per criterion, in Open edX order: staff, peers, the learner. One assessor needs
  // no list: the total already says who graded.
  // Demo peers: full marks except one criterion, so the two assessments differ somewhere.
  const peerPicks =
    grader === "peer"
      ? picks
      : ora.criteria.map((c, i) => {
          const byPoints = c.options.map((o) => o.points).sort((x, y) => y - x);
          return (i === 1 ? byPoints[1] : undefined) ?? byPoints[0] ?? 0;
        });
  const choice = (c: OraContent["criteria"][number], points: number | undefined) =>
    c.options.find((o) => o.points === points)?.label;
  const assessorsOf = (c: OraContent["criteria"][number], i: number) => {
    const all = [
      { who: "Staff grade", choice: grader === "staff" ? choice(c, picks[i]) : undefined },
      {
        who: "Peer median",
        choice: !hasPeer
          ? undefined
          : peerPending
            ? "Waiting for peer reviews"
            : choice(c, peerPicks[i]),
      },
      {
        who: "Your self-assessment",
        choice: grader === "self" ? undefined : choice(c, selfPicks?.[c.id]),
      },
    ].filter((a): a is { who: string; choice: string } => Boolean(a.choice));
    if (all.length < 2) return undefined;
    // Assessors who chose the same option share one line: "Staff grade and peer median".
    const byChoice = new Map<string, string[]>();
    for (const a of all) byChoice.set(a.choice, [...(byChoice.get(a.choice) ?? []), a.who]);
    return [...byChoice].map(([shared, who]) => ({ who: joinAssessors(who), choice: shared }));
  };
  const breakdown = ora.criteria.map((c, i) => ({
    label: c.label,
    got: picks[i],
    max: c.maxPoints,
    feedbackOnly: c.options.length === 0,
    assessors: c.options.length > 0 ? assessorsOf(c, i) : undefined,
  }));
  // Only one assessment counts; the grade is never a mix.
  const note =
    grader === "staff" && hasPeer && !replacedPeer
      ? "Peer reviews do not change this grade."
      : grader !== "self" && !replacedPeer && typeof selfScore === "number"
        ? "Your self-assessment does not change this grade."
        : undefined;

  const panel: GradePanelProps = {
    score,
    max,
    source: `${pct}% · ${GRADED_BY[grader]}`,
    criteria: breakdown,
    breakdownLabel: BREAKDOWN_LABEL[grader],
    peerPending,
    replacedPeer,
    selfScore,
    // Self only: nobody else has read it, so there is no feedback.
    feedback:
      grader === "self"
        ? undefined
        : {
            from: grader === "peer" ? "Feedback from your peers" : "Feedback from the course team",
            text: replacedPeer
              ? "“Your response plan was stronger than the peer score reflected. Ownership was clearly assigned. Score adjusted.”"
              : "“Clear chart and well-structured limits. The response plan could name an owner for each trigger.”",
          },
  };
  // Staff and peers both commented: one entry each. Open edX names peers "Peer 1", "Peer 2".
  const comments =
    grader === "staff" && hasPeer && !peerPending && panel.feedback
      ? [
          { from: "Course team", text: panel.feedback.text },
          {
            from: "Peer 1",
            text: "“Easy to follow, and the evidence is specific. I would add one more example.”",
          },
        ]
      : undefined;
  if (gradeStyle === "ledger")
    return <GradeLedger {...panel} note={note} comments={comments} />;
  if (gradeStyle === "below") return <GradeBelowFullMarks {...panel} />;

  return (
    <section className={styles.card}>
      {/* DS LMS / ORA · Grade Panel Score (20328:3634): p20, gap 2, r10. Score is
          headline-medium/Bold — semibold until .sk-text-headline-medium-bold exists (CT-22). */}
      <div className={styles.grade}>
        <span className={`sk-text-headline-medium-semibold ${styles.success}`}>
          {score} / {max}
        </span>
        <span className={`sk-text-body-small-medium ${styles.success}`}>
          {pct}% · {GRADED_BY[grader]}
        </span>
      </div>

      {replacedPeer ? (
        <InlineAlert
          tone="warning"
          title="This grade replaced the peer score"
          description="A member of the course team reviewed your submission. The course team's assessment always takes precedence over peer grading."
        />
      ) : null}

        <div className={styles.breakdown}>
          <span className={`sk-text-body-small-medium ${styles.eyebrow}`}>
            {BREAKDOWN_LABEL[grader]}
          </span>
          <ul className={styles.breakdownList}>
            {breakdown.map((b) => (
              <li key={b.label} className={styles.breakdownRow}>
                <span className={styles.breakdownLabel}>
                  <span className={`sk-text-body-medium-regular ${styles.default}`}>{b.label}</span>
                  {peerPending ? (
                    <span className={`sk-text-body-small-regular ${styles.subtle}`}>
                      Staff grade · peer median: waiting for peer reviews
                    </span>
                  ) : null}
                </span>
                {b.feedbackOnly ? (
                  <span className={`sk-text-body-small-regular ${styles.subtle}`}>
                    Feedback only
                  </span>
                ) : (
                  <span
                    className={cn(
                      // DS body-medium/Bold — semibold until .sk-text-body-medium-bold exists (CT-22).
                      "sk-text-body-medium-semibold",
                      styles.breakdownScore,
                      b.got === b.max ? styles.success : styles.warning,
                    )}
                  >
                    {b.got} / {b.max}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>

      {typeof selfScore === "number" ? (
        <div className={styles.selfRow}>
          <span className={`sk-text-body-medium-regular ${styles.muted}`}>
            Your self-assessment
          </span>
          <span className={`sk-text-body-medium-semibold ${styles.default}`}>
            {selfScore} / {max}
            <span className={`sk-text-body-small-regular ${styles.subtle}`}> · not counted</span>
          </span>
        </div>
      ) : null}

      {grader !== "self" ? (
        <div className={styles.feedback}>
          <span className={`sk-text-body-small-medium ${styles.feedbackLabel}`}>
            {grader === "peer" ? "Feedback from your peers" : "Feedback from the course team"}
          </span>
          <p className={`sk-text-body-medium-regular ${styles.primary}`}>
            {replacedPeer
              ? "“Your response plan was stronger than the peer score reflected. Ownership was clearly assigned. Score adjusted.”"
              : "“Clear chart and well-structured limits. The response plan could name an owner for each trigger.”"}
          </p>
        </div>
      ) : null}
    </section>
  );
}

/* ---- An Open Response inside a Reading: text prompts, no files ---- */

/**
 * Figma Reading Row 6 (6014:5054, "Open Response · text only"; Nelson's SKO match review,
 * 28 Oct 2026), staff-graded as every SkillUp ORA: "Your turn", the two-step stepper, one text
 * response per prompt with Save draft, then Submit through the same Submit Gate. Once submitted
 * the answers read back and the page waits for the course team's grade. The Reading itself still
 * completes by hand (Mark as Complete in the feedback row).
 */
export function ReadingOpenResponseBlock({
  topicId,
  openResponse,
}: {
  topicId: string;
  openResponse: ReadingOpenResponse;
}) {
  const state = useLmsStore((s) => s.oraState[topicId]);
  const oraSubmit = useLmsStore((s) => s.oraSubmit);
  const oraReceiveGrade = useLmsStore((s) => s.oraReceivePeerReview);
  const showToast = useLmsStore((s) => s.showToast);
  const [answers, setAnswers] = React.useState<string[]>(() => openResponse.prompts.map(() => ""));
  const [savedAt, setSavedAt] = React.useState<(string | null)[]>(() =>
    openResponse.prompts.map(() => null),
  );
  const [confirming, setConfirming] = React.useState(false);
  const submitted = state?.submitted ?? false;
  const graded = typeof state?.score === "number";
  const ready = answers.every((a) => a.trim().length > 0);
  const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

  return (
    <section className={styles.openResponse}>
      <h2 className={`sk-text-title-large-bold ${styles.default}`}>Your turn</h2>
      <p className={`sk-text-body-large-regular ${styles.openResponseIntro}`}>
        {openResponse.intro}
      </p>

      <Stepper
        step={submitted ? "grade" : "response"}
        steps={[
          { id: "response", label: "Your response", done: submitted },
          { id: "grade", label: "Your grade", done: graded },
        ]}
      />

      {openResponse.prompts.map((prompt, i) => (
        <label key={prompt} className={styles.field}>
          <span className={`sk-text-body-medium-regular ${styles.muted}`}>
            {i + 1} · {prompt}
          </span>
          <span className={`sk-text-body-medium-medium ${styles.default}`}>
            Your response
            <span className={styles.required} aria-hidden>
              *
            </span>
          </span>
          <textarea
            value={answers[i]}
            readOnly={submitted}
            required
            rows={4}
            onChange={(e) => {
              const text = e.target.value;
              setAnswers((prev) => prev.map((a, j) => (j === i ? text : a)));
            }}
            placeholder="Write your response here…"
            className={`sk-text-body-large-regular ${styles.responseInput}`}
          />
          {!submitted ? (
            <span className={styles.draftRow}>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const at = new Date().toLocaleTimeString("en-US", {
                    hour: "numeric",
                    minute: "2-digit",
                  });
                  setSavedAt((prev) => prev.map((s, j) => (j === i ? at : s)));
                }}
              >
                Save draft
              </Button>
              {savedAt[i] ? (
                <span role="status" className={`sk-text-body-small-regular ${styles.subtle}`}>
                  Draft saved at {savedAt[i]} · {words(answers[i])} words
                </span>
              ) : null}
            </span>
          ) : null}
        </label>
      ))}

      {submitted ? (
        graded ? (
          <InlineAlert
            tone="success"
            title={`Graded · ${state!.score} points out of 20`}
            description="The course team graded your responses on the rubric. Your score is in the Progress tab."
          />
        ) : (
          <>
            <InlineAlert
              tone="info"
              title="Waiting for the course team"
              description="Responses submitted. You'll get a notification when your grade is released."
            />
            <div>
              <TestButton
                onClick={() => oraReceiveGrade(topicId, 17, true)}
              >
                Simulate staff grade
              </TestButton>
            </div>
          </>
        )
      ) : confirming ? (
        <div className={`sk-animate-rise sk-enter-only ${styles.gate}`}>
          <span className={`sk-text-body-small-semibold ${styles.gateTag}`}>IRREVERSIBLE</span>
          <span className={`sk-text-body-large-semibold ${styles.warning}`}>
            Submit your responses?
          </span>
          <p className={`sk-text-body-medium-regular ${styles.warning}`}>
            After you submit, you cannot edit your answers. They go to the course team for grading.
          </p>
          <div className={styles.gateActions}>
            <Button
              variant="primary"
              size="md"
              onClick={() => {
                oraSubmit(topicId, "Text response");
                setConfirming(false);
                showToast("Responses submitted. The course team will grade them.");
              }}
            >
              Yes, submit
            </Button>
            <Button variant="secondary" size="md" onClick={() => setConfirming(false)}>
              Keep editing
            </Button>
          </div>
        </div>
      ) : (
        <div className={styles.submitRow}>
          <Button variant="primary" size="md" disabled={!ready} onClick={() => setConfirming(true)}>
            Submit
          </Button>
          {!ready ? (
            <span className={`sk-text-body-small-regular ${styles.subtle}`}>
              Answer both prompts to submit.
            </span>
          ) : null}
        </div>
      )}
    </section>
  );
}

/** Demo grade: every criterion at its top option, except the last `dropped` criteria, which take
 *  their second option. Always a score the rubric can produce. */
function demoGradeScore(ora: OraContent, dropped: number): number {
  return ora.criteria.reduce((sum, c, i) => {
    // A feedback-only criterion (no options, allowed in Studio) adds no points.
    if (!c.options.length) return sum;
    const pts = [...c.options.map((o) => o.points)].sort((a, b) => b - a);
    return sum + (i >= ora.criteria.length - dropped ? (pts[1] ?? pts[0]) : pts[0]);
  }, 0);
}

/** One rubric option per criterion that adds up to `score`, preferring high options on the early
 *  criteria. Falls back to the top option everywhere if no combination exists. */
function demoBreakdown(ora: OraContent, score: number): number[] {
  const opts = ora.criteria.map((c) =>
    c.options.length ? [...c.options.map((o) => o.points)].sort((a, b) => b - a) : [0],
  );
  const walk = (i: number, left: number): number[] | null => {
    if (i === opts.length) return left === 0 ? [] : null;
    for (const p of opts[i]) {
      if (p > left) continue;
      const rest = walk(i + 1, left - p);
      if (rest) return [p, ...rest];
    }
    return null;
  };
  return walk(0, score) ?? opts.map((o) => o[0]);
}
