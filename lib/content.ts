import { COURSES } from "./courses";
import type { CourseContent } from "./courses/types";
import { getCourseForTopic, topicDownloads as seedDownloads } from "./data";
import type { DownloadFile, FlatTopic, TopicType, TranscriptLine } from "./types";
import { durationToSeconds } from "./utils";

/**
 * Dummy content for every topic type so the prototype feels complete when you
 * navigate the whole course. Deterministic, Six-Sigma-themed, derived from the
 * topic's title/type. The Video topic keeps its real transcript (lib/data).
 *
 * The two platform courses with an outline of their own never print the Six Sigma
 * sample: a few of their topics have a body written for them and the rest get
 * wording that names no subject (see "Courses with their own content" at the end).
 */

export interface ArticleContent {
  byline: { author: string; date: string; readingTime: string };
  lede: string;
  sections: { heading: string; paragraphs: string[] }[];
  pullQuote: { text: string; attribution: string };
  takeaways: string[];
}

export interface QuizOption {
  id: string;
  label: string;
  correct?: boolean;
  /** Answer-specific feedback, shown after submit for the chosen option. */
  feedback?: string;
}

export interface QuizQuestion {
  question: string;
  options: QuizOption[];
  /**
   * Answer cardinality (CAPA). false/undefined = single-select
   * (`multiplechoiceresponse` → radio); true = multi-select
   * (`choiceresponse` → checkbox). Drives the option marker (BR-3).
   */
  multiSelect?: boolean;
  /** Revealed by "Show answer" — the platform's <solution> block. */
  explanation?: string;
  /** Authored `<demandhint>` list. The platform accumulates them, 1..N. */
  hints?: string[];
  /** The block's `display_name`, printed above the question in A-1. */
  platformPrompt?: string;
  /** Topic this question draws on, for the "review lesson" link after a wrong answer. */
  reviewTopicId?: string;
  reviewTopicTitle?: string;
}

/**
 * Which experience the preview switch selects (quizzes/08-two-modes.md §2).
 *
 * A — the platform page. It renders as A-2 when the quiz is one CAPA problem
 *     (`bucket`) and as A-1 when each question is its own problem.
 * B — the parked stepper: an entry screen, one question at a time, and results
 *     in place.
 *
 * A-1, A-2 and B are the recorded names (decision 14 Aug 2026: A-2 is the
 * build target, A-1 is rejected, B is parked). `quizPattern` returns that
 * name. The switch itself stays `A | B`: A-1 and A-2 are how a platform page
 * is authored, not a third preview the demo menu can pick.
 *
 * The mode belongs to the quiz, not the question and not the course. The
 * prototype defaults to A so an unconfigured quiz behaves as production does;
 * the design system defaults the other way because it is a design tool.
 */
export type QuizMode = "A" | "B";

/**
 * The three recorded quiz patterns (quizzes/08-two-modes.md, 14 Aug 2026).
 *
 * A-1 — one CAPA problem per question, so each question submits on its own.
 * A-2 — one CAPA problem for the set, so one Submit scores every question.
 * B — the stepper. One question is on screen, with an entry screen and results.
 */
export type QuizPattern = "A-1" | "A-2" | "B";

/**
 * Quiz configuration. On Open edX this is NOT part of the problem — graded /
 * attempts / weight live on the subsection, and the same problem blocks are
 * reused across Practice, Graded and Final Exam. We mirror that here.
 */
export interface QuizConfig {
  variant: "practice" | "graded" | "final";
  label: string;
  mode: QuizMode;
  /**
   * Maximum Attempts as the platform stores it, per problem.
   * `undefined` = blank, which means **unlimited on an ordinary problem** and
   * **one on a timed exam** — never render "unlimited" when `isTimed`.
   */
  maxAttempts?: number;
  /** A timed exam reads a blank attempts field as one attempt, not unlimited. */
  isTimed?: boolean;
  /** % of the final grade; undefined for practice */
  weightPct?: number;
  passThresholdPct: number;
  estMinutes: number;
  /** Graded quizzes warn that a submitted answer cannot be changed. */
  submitIsFinal: boolean;
  /** Shuffled questions need Reset before a second submit — the retry owns both steps. */
  rerandomize?: boolean;
  /** `show_correctness: never` — submitted, but the result is masked. */
  resultsWithheld?: boolean;
  /**
   * Authoring model (spec §11). `false` = one `problem` per question, which is
   * what mode A-1 renders. `true` = the bucket: every question lives in ONE
   * CAPA problem, so the platform gives one Submit, one pooled attempt count
   * and one score, with partial credit per correct question.
   */
  bucket?: boolean;
  /** The bucket's own `display_name`, printed once above the whole set. */
  bucketPrompt?: string;
}

export function quizPattern(config: Pick<QuizConfig, "mode" | "bucket">): QuizPattern {
  if (config.mode === "B") return "B";
  return config.bucket ? "A-2" : "A-1";
}

export interface ActivityContent {
  /**
   * How the activity is delivered. In our production courses these are SCORM
   * packages (Articulate) rendered in an iframe; the checklist is the fallback
   * for activities authored as plain HTML.
   */
  kind: "scorm" | "checklist";
  intro: string;
  steps: { title: string; detail: string }[];
  /** SCORM only — shown so the learner knows what they are about to open. */
  packageLabel?: string;
  packageSizeLabel?: string;
  /** The worksheet the steps refer to, as the Downloads tab lists it. Without one, the plain worksheet. */
  file?: { name: string; size: string };
  /**
   * SCORM only: a real package to play, its launch file under `public/scorm/` ("/scorm/<slug>/index.html").
   * Without one, the player shows its sample package.
   */
  packageUrl?: string;
  /**
   * SCORM only: false when the package never reports a status (Studio warns the author; Activity
   * card C1). The topic then completes by hand, like a reading: Mark as Complete, and Next asks.
   */
  reportsCompletion?: boolean;
}

export interface DiscussionThread {
  author: string;
  timestamp: string;
  content: string;
  replies: number;
  upvotes: number;
}

/**
 * ADDING A NEW TOPIC CONTENT TYPE — READ THIS FIRST
 *
 * A type is not one definition; it is an entry in every list that describes
 * topics. Miss one and the type still renders, so nothing looks broken — it
 * just behaves differently from every other type, and the defect only shows up
 * when two types are compared side by side. Every item below was found broken
 * in this codebase after adding a type:
 *
 *   1. TopicType union .................. lib/types.ts
 *   2. TopicFamily union ................ below
 *   3. topicFamily() .................... below            (else: falls back to Reading)
 *   4. topicDescription() ............... below            (else: echoes the topic title)
 *   5. getDownloads() ................... below            (else: shows a generic file)
 *   6. PRIMARY_LABEL .................... PlayerShell.tsx  (else: unlabelled first tab)
 *   7. hasInFrameAction ................. PlayerShell.tsx  (else: two Mark-as-Complete)
 *   8. the view switch .................. TopicBody.tsx
 *   9. topicTypeIcon() .................. lib/icons.tsx
 *  10. SHORT_LABELS ..................... lib/utils.ts     (else: truncates in sidebar)
 *  11. ALL_TOPIC_TYPES .................. TopicTypeBadge.tsx
 *
 * Worth converting into a test that fails on an unregistered family rather
 * than relying on memory. See LMS-HANDOFF/topic-types-inventory.md section 6.
 */
/** High-level family used to pick the right player view. */
export type TopicFamily =
  | "video"
  | "reading"
  | "assessment"
  | "graded"
  | "activity"
  | "lab"
  | "ora"
  | "lessonPage"
  | "podcast"
  | "vilt"
  | "blocked";

export function topicFamily(type: TopicType): TopicFamily {
  switch (type) {
    case "Video":
      return "video";
    case "Reading":
      return "reading";
    case "Lesson Page":
      return "lessonPage";
    case "Quiz":
    case "Practice Assignment":
      return "assessment";
    case "Peer-graded":
    case "Peer Review":
    case "Project":
      // Open Response Assessment: submit, then the assessment steps of its template (OraView).
      return "ora";
    case "Graded Assignment":
      return "graded";
    case "Activity":
      return "activity";
    case "Lab":
      // A Lab is not an Activity: SCORM runs interactively in an iframe,
      // whereas a Lab is a notebook you download and run offline.
      return "lab";
    case "Podcast":
      return "podcast";
    case "VILT-Live Session":
    case "VILT-Recording":
      return "vilt";
    case "Programming Assignment":
    case "Role Play":
    case "Dialogue":
      // Coursera-native types with no stock Open edX path — represented as a
      // "needs a platform decision" state rather than a working topic.
      return "blocked";
    default:
      return "reading";
  }
}

/**
 * An Open Response inside a Reading (Figma Reading Row 6, 6014:5054, "Open Response · text
 * only"; Nelson's SKO match review, 28 Oct 2026): written prompts at the end of the read, no
 * file upload, graded by the course team on a rubric (no peer or self step on SkillUp courses).
 * Seeded on one Six Sigma reading, m2-t2.
 */
export interface ReadingOpenResponse {
  description: string;
  intro: string;
  prompts: string[];
}

const READING_OPEN_RESPONSES: Record<string, ReadingOpenResponse> = {
  "m2-t2": {
    description: "A short read and two written prompts to apply the idea to your own team.",
    intro:
      "Answer both prompts in your own words. Your draft saves as you type; once you submit, the course team grades it against the rubric and you can no longer edit it.",
    prompts: [
      "In your own words, what counts as a defect in your team's work?",
      "Which process would you baseline first, and why?",
    ],
  },
};

export function getReadingOpenResponse(topic: FlatTopic): ReadingOpenResponse | undefined {
  return ownContent(topic) ? undefined : READING_OPEN_RESPONSES[topic.id];
}

/** Short description shown in the Topic Header for non-video topics. */
export function topicDescription(topic: FlatTopic): string {
  const fam = topicFamily(topic.type);
  const openResponse = getReadingOpenResponse(topic);
  if (openResponse) return openResponse.description;
  switch (fam) {
    case "video":
      return `A short video lesson, with a synced transcript you can search and take notes from.`;
    case "reading":
      return `A short read on “${topic.title}”, with the key ideas you need before moving on.`;
    case "assessment": {
      // A 3-level course has an implicit module with no title, so there may be
      // no lesson or module name to refer to.
      const context = topic.lessonLabel || topic.moduleTitle;
      return context
        ? `Check your understanding of ${context}. You can retake this as many times as you like.`
        : `Check your understanding before moving on. You can retake this as many times as you like.`;
    }
    case "graded":
      return `Apply what you've learned and submit your work. This assignment counts toward your final grade.`;
    case "activity":
      return topic.moduleTitle
        ? `An interactive exercise to practice the concepts from ${topic.moduleTitle}.`
        : `An interactive exercise to practice the concepts from this course.`;
    case "ora":
      // Staff-graded on SkillUp courses: no peer or self assessment (28 Oct 2026).
      return `A project graded by the course team. You'll submit your work and receive a grade on the rubric.`;
    case "lessonPage":
      return `A guided page that brings together everything on this topic: video, notes, diagrams and downloads.`;
    case "lab":
      return (
        getPartnerLab(topic)?.description ??
        `A hands-on lab you run on your own machine. Nothing is submitted and it isn't graded.`
      );
    case "podcast":
      return `A conversation you can listen to on the move, with chapters to jump between.`;
    case "vilt":
      return `A live, instructor-led session with your cohort.`;
    case "blocked":
      return `This content type isn't available on the platform yet. It needs a build-or-buy decision first.`;
    default:
      return topic.title;
  }
}

/**
 * Footer-meta contract (topic-types-inventory §175). The Author & Updated Date
 * row is kept only on authored content that changes over time and dropped on
 * assessment / interactive / live types (no single author, no meaningful
 * "updated"). Video is excluded here because it carries its own chrome footer.
 * The feedback row (Like/Dislike/Report) stays on every type — handled in the shell.
 */
export const FOOTER_AUTHOR_FAMILIES: TopicFamily[] = ["reading", "lessonPage", "lab", "podcast"];

export interface TopicByline {
  author: string;
  role: string;
  /** "Updated {updated}" — e.g. "May 2026". */
  updated: string;
}

export function getByline(topic: FlatTopic): TopicByline {
  const own = ownContent(topic);
  if (own) return own.byline;
  return {
    author: "Dr. Sarah Chen",
    role: "Lead instructor · ASQ-Certified Six Sigma Black Belt",
    updated: "May 2026",
  };
}

export interface BlockedInfo {
  /** Short badge label, e.g. "No edX equivalent". */
  badge: string;
  what: string;
  whyBlocked: string;
  possiblePath: string;
  note?: string;
}

/** Per-type detail for the blocked content types (Coursera-native, no stock edX path). */
export function getBlockedInfo(topic: FlatTopic): BlockedInfo {
  switch (topic.type) {
    case "Programming Assignment":
      return {
        badge: "Needs infrastructure",
        what: "An in-browser, auto-graded coding notebook. The learner writes and runs code and it's graded on the spot, across languages.",
        whyBlocked: "Open edX has no stock in-browser auto-grader; the grading happens off-platform.",
        possiblePath: "External Grader via XQueue (provisional), or an LTI bridge to JupyterHub.",
        note: "Not a duplicate of Lab: a Lab is downloaded and run offline, ungraded; this runs and grades in the browser. If Labs migrate here, 24 topics are affected.",
      };
    case "Role Play":
      return {
        badge: "No edX equivalent",
        what: "An AI-driven scenario where the learner holds a conversation in a role: rehearsing a negotiation, an interview, a difficult conversation.",
        whyBlocked: "There is no Open edX component for a live LLM conversation.",
        possiblePath: "A custom XBlock with LLM integration, or an LTI launch to an external AI tool.",
        note: "Same engine as Dialogue in a different mode, so one build-or-buy decision covers both.",
      };
    case "Dialogue":
      return {
        badge: "No edX equivalent",
        what: "Free-form AI conversational practice: a back-and-forth with an AI partner to rehearse a skill until it sticks.",
        whyBlocked: "Like Role Play, it needs an LLM in the loop, which Open edX doesn't provide.",
        possiblePath: "Most likely the same component as Role Play, in a different mode.",
      };
    default:
      return {
        badge: "Not available yet",
        what: "This content type isn't available on the platform yet.",
        whyBlocked: "No stock Open edX path.",
        possiblePath: "To be decided.",
      };
  }
}

/**
 * Transcript for a video topic. Returns the real seeded transcript when present
 * (m3-t1), otherwise a deterministic dummy so every video topic has captions to
 * read + anchor notes to. Non-video topics return [] (no transcript tab body).
 */
export function getTranscript(topic: FlatTopic): TranscriptLine[] {
  if (topic.transcript && topic.transcript.length) return extendTranscript(topic, topic.transcript);
  // A YouTube video has no transcript in the player (Vikas, 4 Nov 2026): none is invented for it.
  if (topicFamily(topic.type) !== "video" || topic.youtube) return [];

  const subject = topic.title.replace(/[.\s]+$/, "");
  const mod = topic.moduleTitle;
  const lines = [
    `Welcome back. In this lesson we work through ${subject} and where it fits within ${mod}.`,
    `By the end you should be able to explain it in your own words and apply it to a real piece of work.`,
    `Let's start with the why. Getting ${subject} right is what keeps the rest of the workflow from drifting.`,
    `Teams that skip this step usually find out later, when a decision has to be undone and the cost is higher.`,
    `Here's the core idea: keep it concrete, measurable, and tied to what the customer actually cares about.`,
    `Concrete means you could point to it. Measurable means you would know if it changed. Tied to the customer means someone outside the team would notice.`,
    `A common pitfall is jumping straight to a fix before the problem is properly defined, and we'll avoid that.`,
    `So before any solution, write the problem down in one sentence, and check that everyone reads it the same way.`,
    `Notice how each step feeds the next: define the problem, measure the baseline, then act on what the data says.`,
    `The baseline matters more than it looks. Without it, you can't tell an improvement from a good week.`,
    `Let's walk through a quick example so the concept sticks before you try it yourself in the activity.`,
    `Imagine a team that sees fewer people finishing a sign-up form. The first instinct is to redesign the form.`,
    `Instead, they first check where people stop, on which device, and since when. That narrows the problem a lot.`,
    `It turns out most drop-offs happen on one step, on phones, after a recent change. Now the fix is small and obvious.`,
    `That's the pattern to remember: look before you change, and change the smallest thing that explains the data.`,
    `Let's pause on a question you might be asking: how much analysis is enough before acting?`,
    `A good rule is to stop when the next piece of evidence would not change your decision.`,
    `Before we wrap up, three things to keep: define the problem first, know your baseline, and change one thing at a time.`,
    `In the activity that follows you'll apply this to a short case. Take your time with the first step.`,
    `That's the essence of ${subject}. In the next topic we build on it, so jot down anything you want to revisit.`,
  ];
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const spoken = ownContent(topic) ? plainTranscript(subject, mod) : lines;
  // Spread the lines across the whole video, so the transcript follows playback to the end
  // instead of stopping in the first minutes (at least 18 s per line on a short video).
  const step = Math.max(18, Math.floor(getMediaSeconds(topic) / spoken.length));
  return spoken.map((text, i) => ({ id: `${topic.id}-l${i + 1}`, ts: fmt(i * step), text }));
}

const tsToSeconds = (ts: string) => {
  const [m, sec] = ts.split(":").map(Number);
  return (m || 0) * 60 + (sec || 0);
};
const secondsToTs = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/**
 * Prototype only, for testing: a written transcript covers the first two minutes or so of a
 * 6–25 min video, so the transcript stopped following playback early. The written lines stay as
 * they are; continuation lines run from there to the end of the video, closing with a recap.
 * They are filler, not course content: replace them when a full transcript is written.
 */
function extendTranscript(topic: FlatTopic, written: TranscriptLine[]): TranscriptLine[] {
  const total = getMediaSeconds(topic);
  const last = tsToSeconds(written[written.length - 1].ts);
  if (topic.youtube || total - last < 60) return written;
  const subject = topic.title.replace(/[.\s]+$/, "");
  const more = [
    `Let's take that one step further and look at how it plays out in real work.`,
    `In practice, the hard part is rarely knowing the idea. It is applying it consistently when time is short.`,
    `So here is a short routine you can follow each time, and adapt as you get more confident.`,
    `First, write down what you are trying to achieve, in one sentence that someone else could check.`,
    `Second, look at what you have today. Note it plainly, before you decide what to change.`,
    `Third, make one change, and compare the result with what you noted. One change at a time keeps the cause clear.`,
    `Let's run through that routine on the example from earlier, step by step.`,
    `Notice where the first draft was vague. Naming the goal precisely already rules out several options.`,
    `Now compare the before and after. The difference is small on the page, but it changes what the reader does.`,
    `A question that comes up often here: what if the result is not clearly better? Then keep the simpler version.`,
    `Another common question: how much of this can a tool do for you? It can draft and compare. The judgement stays with you.`,
    `Before the activity, a quick check: could you explain the routine to a colleague in under a minute?`,
    `If not, pause the video and replay the last part. It is the piece the activity relies on most.`,
    `Let's recap ${subject}: be clear on the goal, look before you change, and change one thing at a time.`,
    `That's it for this video. The next topic builds on it, so keep your notes from this one at hand.`,
  ];
  const step = Math.max(15, Math.floor((total - last) / (more.length + 1)));
  return [
    ...written,
    ...more.map((text, i) => ({ id: `${topic.id}-more${i + 1}`, ts: secondsToTs(last + step * (i + 1)), text })),
  ];
}

/**
 * The caption cues of a video topic: the lines the player prints over the picture, one at
 * a time. They are the topic's transcript. A course with its own content shows captions
 * only on a video whose transcript is written (the plain wording that fills its
 * Transcript tab is not a caption); the sample courses caption every video.
 */
export function getCaptions(topic: FlatTopic): TranscriptLine[] {
  if (topic.transcript && topic.transcript.length) return getTranscript(topic);
  return ownContent(topic) ? [] : getTranscript(topic);
}

/**
 * One timed line of a video embedded in another topic (a Lesson Page video block, a session
 * recording): what the player captions. Optional where it is written, 10 Oct 2026: an
 * embedded video with no transcript has no caption, as a video topic.
 */
export type TranscriptCue = Pick<TranscriptLine, "ts" | "text">;

/** The length of a video or audio topic in seconds, read from its `duration` ("12 min", "3m 20s"). */
export function getMediaSeconds(topic: FlatTopic): number {
  return durationToSeconds(topic.duration);
}

export function getArticle(topic: FlatTopic): ArticleContent {
  const own = ownContent(topic);
  if (own) {
    return {
      byline: { author: own.byline.author, date: `Updated ${own.byline.updated}`, readingTime: topic.duration },
      ...(own.articles[topic.id] ?? plainArticle(topic)),
    };
  }
  return {
    byline: { author: "Dr. Sarah Chen", date: "Updated May 2026", readingTime: topic.duration },
    lede: `${topic.title} is a cornerstone of the ${topic.moduleTitle} module. This reading distils the essentials so you can apply them with confidence in the assignments that follow.`,
    sections: [
      {
        heading: "Why it matters",
        paragraphs: [
          "In process improvement, clarity beats cleverness. Before optimizing anything, you need a shared, measurable definition of the problem, otherwise teams optimize different things and progress stalls.",
          "Six Sigma gives us a disciplined way to define, measure and reduce variation. The goal is not perfection; it is predictability: outcomes you can rely on, batch after batch.",
        ],
      },
      {
        heading: "The core idea",
        paragraphs: [
          "Start from the customer. A defect is anything the customer would consider a failure, so the first job is to translate vague expectations into specific, measurable requirements (the “critical to quality” characteristics).",
          "With requirements in hand, you can baseline current performance, find the vital few causes of variation, and put controls in place so improvements actually stick.",
        ],
      },
    ],
    pullQuote: {
      text: "You can't improve what you can't measure, and you can't measure what you haven't defined.",
      attribution: "Six Sigma Black Belt handbook",
    },
    takeaways: [
      "Define the problem in the customer's terms before touching the process.",
      "Baseline current performance so improvement is provable, not anecdotal.",
      "Target the vital few causes of variation, not the trivial many.",
      "Lock in gains with controls, or the process will drift back.",
    ],
  };
}

export function getQuiz(topic: FlatTopic): QuizQuestion[] {
  const own = ownContent(topic);
  if (own) return own.quizzes[topic.id] ?? own.quiz;
  return [
    {
      question: "What is the primary goal of Six Sigma?",
      // The block display_name the platform prints above every question. The
      // same generic line repeats down the page — that repetition is the point.
      platformPrompt: "Choose the correct option",
      hints: [
        "Think about what varies between two units coming off the same line.",
        "Speed and headcount are outcomes of a stable process, not the target.",
        "The goal is predictability: the same result, batch after batch.",
      ],
      explanation:
        "Six Sigma is a data-driven methodology for reducing variation. Fewer defects follow from a more predictable process; speed and headcount are outcomes, never the goal.",
      reviewTopicId: "m3-t1",
      reviewTopicTitle: "Introduction to the DMAIC methodology",
      options: [
        {
          id: "a",
          label: "Reduce process variation and defects",
          correct: true,
          feedback: "Correct. Controlling variation is what makes a process predictable and defect-free.",
        },
        {
          id: "b",
          label: "Increase production speed at any cost",
          feedback: "Speed gained by ignoring quality creates rework, which raises variation rather than lowering it.",
        },
        {
          id: "c",
          label: "Eliminate all documentation",
          feedback: "The opposite. Six Sigma depends on documented baselines and control plans to prove improvement.",
        },
        {
          id: "d",
          label: "Replace staff with automation",
          feedback: "Automation may be an improvement you choose, but it is not the objective of the methodology.",
        },
      ],
    },
    {
      question: "In DMAIC, which phase establishes the baseline performance?",
      platformPrompt: "Choose the correct option",
      explanation:
        "Measure comes second precisely so you can quantify the current state before changing anything. Without a baseline there is nothing to compare an improvement against.",
      reviewTopicId: "m3-t2",
      reviewTopicTitle: "The define phase",
      options: [
        { id: "a", label: "Define", feedback: "Define frames the problem and the customer requirements. It does not yet quantify performance." },
        { id: "b", label: "Measure", correct: true, feedback: "Correct. Measure captures the baseline you will improve against." },
        { id: "c", label: "Improve", feedback: "Improve comes after you already know the baseline and the root causes." },
        { id: "d", label: "Control", feedback: "Control locks in the gain at the end; the baseline is set much earlier." },
      ],
    },
    {
      question: "\u201cCritical to Quality\u201d characteristics are derived from\u2026",
      explanation:
        "CTQs translate the voice of the customer into measurable requirements. If a characteristic cannot be traced back to a customer need, it is not a CTQ.",
      reviewTopicId: "m3-t3",
      reviewTopicTitle: "The measure phase",
      options: [
        { id: "a", label: "The customer's requirements", correct: true, feedback: "Correct. CTQs always start from the voice of the customer." },
        { id: "b", label: "The finance department", feedback: "Budget shapes what you can do, but it does not define quality for the customer." },
        { id: "c", label: "Competitor pricing", feedback: "Useful market context, but pricing is not a quality characteristic." },
        { id: "d", label: "Random sampling", feedback: "Sampling is how you measure a CTQ. It is not where the CTQ comes from." },
      ],
    },
  ];
}

/**
 * Practice, graded or final. The title used to carry this ("Graded Quiz:", "Final Exam:").
 * It now lives on the badge: `assignmentType` when the course names it, otherwise the topic
 * type (a Quiz is graded; "Final Assessment" still says final) — never a prefix on the title.
 */
export function quizVariant(topic: FlatTopic): "practice" | "graded" | "final" {
  const assignment = (topic.assignmentType ?? "").toLowerCase();
  const title = topic.title.toLowerCase();
  if (assignment.includes("practice")) return "practice";
  if (
    assignment.includes("final") ||
    assignment.includes("exam") ||
    title.includes("final") ||
    title.includes("exam")
  ) {
    return "final";
  }
  if (
    assignment.includes("graded") ||
    topic.type === "Graded Assignment" ||
    topic.type === "Quiz" ||
    title.includes("graded")
  ) {
    return "graded";
  }
  return "practice";
}

/**
 * Quiz configuration for a topic. Mirrors Open edX: these values come from the
 * SUBSECTION (grading policy + assignment type), not from the problem blocks.
 */
export function getQuizConfig(topic: FlatTopic, mode?: QuizMode): QuizConfig {
  const variant = quizVariant(topic);
  const isFinal = variant === "final";
  const isGraded = variant === "graded" || isFinal;

  // A is the platform page, so every quiz opens in A. B is reached only by
  // asking for it in the demo menu — a reviewer should have to choose the
  // parked stepper, never wander into it. A renders as A-2 or A-1 from the
  // authoring below; the preview switch does not pick between them.
  const resolved: QuizMode = mode ?? "A";

  if (isFinal) {
    return {
      variant: "final",
      ...bucketFields(topic, "final"),
      label: "Final exam",
      mode: resolved,
      maxAttempts: 1,
      weightPct: 40,
      passThresholdPct: 70,
      estMinutes: 20,
      submitIsFinal: true,
      rerandomize: true,
    };
  }
  if (isGraded) {
    return {
      variant: "graded",
      ...bucketFields(topic, "graded"),
      label: "Graded quiz",
      mode: resolved,
      maxAttempts: 2,
      weightPct: 20,
      passThresholdPct: 70,
      estMinutes: 10,
      submitIsFinal: true,
      rerandomize: true,
    };
  }
  return {
    variant: "practice",
    ...bucketFields(topic, "practice"),
    label: "Practice quiz",
    mode: resolved,
    // Blank Maximum Attempts. On an ordinary problem that means unlimited, and
    // the catalogue audit confirms it is what practice quizzes actually carry:
    // 31 questions at 2 attempts (graded/final), the rest with no limit. An
    // earlier note here claimed the platform cannot express unlimited — that
    // came from over-reading one vendor sentence and is retracted (spec §9.4).
    maxAttempts: undefined,
    weightPct: undefined,
    passThresholdPct: 60,
    estMinutes: 4,
    submitIsFinal: false,
  };
}

/**
 * The quiz header's type badge: the grading policy's assignment type of a graded quiz, as the
 * course names it (`Topic.assignmentType`). Without one, a Quiz is "Graded quiz", a final
 * assessment is "Final exam", and an ungraded quiz is "Practice". The title does not carry
 * that word.
 */
export function quizBadgeLabel(topic: FlatTopic): string {
  if (topic.assignmentType) return topic.assignmentType;
  const variant = quizVariant(topic);
  if (variant === "final") return "Final exam";
  if (variant === "graded") return "Graded quiz";
  return "Practice";
}

/**
 * Display name for a practice quiz's single problem. Figma A-2 (5200:30468)
 * prints "Knowledge check" once above the set.
 */
const PRACTICE_BUCKET_PROMPT = "Knowledge check";

/**
 * Quizzes authored as one CAPA problem whose prompt is not the practice default.
 * Practice quizzes are A-2 without an entry here. Graded and final quizzes stay
 * A-1 (one Submit per question) unless listed — m3-t4k is a final exam that is
 * still one problem.
 */
const BUCKET_QUIZZES: Record<string, string> = {
  "m3-t4k": "Final assessment",
};

function bucketFields(
  topic: FlatTopic,
  variant: QuizConfig["variant"],
): Pick<QuizConfig, "bucket" | "bucketPrompt"> | Record<string, never> {
  const authored = BUCKET_QUIZZES[topic.id];
  if (authored) return { bucket: true, bucketPrompt: authored };
  // A-1 was rejected on 14 Aug 2026. Practice is one problem and one Submit.
  if (variant === "practice") return { bucket: true, bucketPrompt: PRACTICE_BUCKET_PROMPT };
  return {};
}

/**
 * Above this an attempts count stops being a meaningful constraint, so the
 * pill is hidden rather than printing noise like "100 attempts". Never
 * substitute the word "unlimited" for a high number: say the number, or
 * nothing (spec §9.4).
 */
export const ATTEMPTS_DISPLAY_CEILING = 10;

/**
 * How the attempts allowance should read, or undefined to render nothing.
 *
 * An attempt is one run through the WHOLE quiz, not a retry of one question
 * (spec §9.3) — so this is quiz-level information, and the copy must never
 * scope it to the question in front of the learner.
 */
export function attemptsLabel(config: QuizConfig): string | undefined {
  if (typeof config.maxAttempts === "number") {
    return config.maxAttempts <= ATTEMPTS_DISPLAY_CEILING
      ? `${config.maxAttempts} ${config.maxAttempts === 1 ? "attempt" : "attempts"}`
      : undefined;
  }
  // Blank means one attempt on a timed exam and unlimited elsewhere. Telling a
  // learner they have unlimited tries at a one-shot exam is the dangerous
  // direction of this mistake, so the timed case never says "unlimited".
  return config.isTimed ? "1 attempt" : "Unlimited attempts";
}

export function getActivity(topic: FlatTopic): ActivityContent {
  // Branching / scenario activities are authored as SCORM packages.
  const isScorm = /scenario|match|connect|simulat/i.test(topic.title);
  const activity: ActivityContent = {
    kind: isScorm ? "scorm" : "checklist",
    packageLabel: "Articulate Storyline package",
    packageSizeLabel: "8.4 MB",
    intro: `Work through the steps below. Tick each one as you go and your progress is saved automatically. This activity should take about ${topic.duration.replace(/^approx\.\s*|\s*approx\.$/g, "")}.`,
    steps: [
      {
        title: "Map the process",
        detail: "Sketch the current process as a simple flow of steps, from trigger to outcome.",
      },
      {
        title: "Mark the pain points",
        detail: "Highlight where defects, delays or rework most often occur.",
      },
      {
        title: "Pick one improvement",
        detail: "Choose the single change with the best effort-to-impact ratio and note why.",
      },
      {
        title: "Define a metric",
        detail: "Decide how you'll measure whether the change actually worked.",
      },
    ],
  };
  const own = ownContent(topic);
  if (!own) return activity;
  // A course's own activity is a checklist unless it says otherwise: its steps are the exercise.
  const written = own.activities?.[topic.id];
  return written ? { kind: "checklist", ...written } : { ...activity, steps: PLAIN_ACTIVITY_STEPS };
}

export function getDiscussionThreads(topic: FlatTopic): DiscussionThread[] {
  if (ownContent(topic)) return PLAIN_DISCUSSION_THREADS;
  return [
    {
      author: "Carlos M.",
      timestamp: "2 hours ago",
      content:
        "Great prompt. In my team the hardest part was agreeing what counted as a defect. Once we nailed that, the metrics fell into place.",
      replies: 3,
      upvotes: 12,
    },
    {
      author: "Aisha R.",
      timestamp: "Yesterday",
      content:
        "We baselined before changing anything and it saved us. Turns out the “obvious” fix would have made variation worse.",
      replies: 1,
      upvotes: 8,
    },
  ];
}

/** Per-topic downloads. Uses the seeded files when present, else type-appropriate dummies. */
/** File-type chip derived from the extension — one source of truth per file. */
function extType(name: string): DownloadFile["type"] {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const map: Record<string, DownloadFile["type"]> = {
    pdf: "PDF",
    doc: "DOCX",
    docx: "DOCX",
    xls: "XLSX",
    xlsx: "XLSX",
    csv: "CSV",
    ppt: "PPTX",
    pptx: "PPTX",
    zip: "ZIP",
    txt: "TXT",
    srt: "SRT",
    ipynb: "IPYNB",
    mp3: "MP3",
  };
  return map[ext] ?? "TXT";
}

export function getDownloads(topic: FlatTopic): DownloadFile[] {
  const base = topic.id;
  const make = (type: DownloadFile["type"], name: string, size: string): DownloadFile => ({
    id: `${base}-${name}`,
    topicId: topic.id,
    type,
    name,
    size,
    addedAt: "2026-05-15T00:00:00Z",
  });

  const fam = topicFamily(topic.type);

  // Blocked types aren't real topics — no files.
  if (fam === "blocked") return [];

  // Video topics expose their transcript as a downloadable resource here
  // (rather than a separate "download transcript" control on the player).
  const transcriptFile: DownloadFile[] =
    fam === "video" ? [make("TXT", "Transcript (English).txt", "14 KB")] : [];

  const seeded = seedDownloads(topic.id);
  if (seeded.length) return [...seeded, ...transcriptFile];

  let files: DownloadFile[];
  switch (fam) {
    case "reading":
      files = [
        make("PDF", "reading-notes.pdf", "120 KB"),
        make("PDF", "further-reading.pdf", "88 KB"),
      ];
      break;
    case "assessment":
    case "graded":
      files = [
        make("PDF", "assignment-brief.pdf", "96 KB"),
        make("DOCX", "submission-template.docx", "54 KB"),
      ];
      break;
    case "activity": {
      // The worksheet a course named for this activity, so the steps and the tab agree.
      const file = getActivity(topic).file;
      files = [file ? make(extType(file.name), file.name, file.size) : make("XLSX", "activity-worksheet.xlsx", "32 KB")];
      break;
    }
    case "lessonPage": {
      // Derive from the page's own file blocks, so the Downloads tab and the
      // content agree instead of advertising a file that isn't on the page.
      files = getLessonPage(topic)
        .blocks.filter((b): b is Extract<LessonBlock, { kind: "file" }> => b.kind === "file")
        .map((b) => make(extType(b.name), b.name, b.size));
      break;
    }
    case "lab":
      // Same principle: the lab's own assets are what the learner needs.
      // A partner lab has no files of ours: everything is on the partner's platform.
      {
        const lab = getLab(topic);
        files = lab.kind === "download" ? lab.files.map((f) => make(extType(f.name), f.name, f.size)) : [];
      }
      break;
    case "ora":
      files = [
        make("PDF", "project-brief.pdf", "180 KB"),
        make("DOCX", "submission-template.docx", "62 KB"),
      ];
      break;
    case "podcast":
      files = [make(extType("episode-audio.mp3"), "episode-audio.mp3", "18 MB")];
      break;
    case "vilt":
      files = [make("PDF", "session-slides.pdf", "2.1 MB")];
      break;
    default:
      files = [make("PDF", "resources.pdf", "110 KB")];
  }
  return [...files, ...transcriptFile];
}

/* ---------------------------------------------------------------- VILT --- */

/**
 * VILT is one Topic Content Type whose underlying asset changes over time:
 * pre-live has no asset at all (only scheduling metadata), live is an external
 * stream, and the recording is a Video asset. The player therefore renders one
 * row that changes stage, not three separate types.
 */
export type ViltStage = "pre-live" | "live" | "recording";

export interface ViltSession {
  stage: ViltStage;
  title: string;
  /** Human date/time as the learner sees it. */
  whenLabel: string;
  durationLabel: string;
  host: string;
  platform: "Zoom" | "Teams";
  /** Minutes until start — drives the countdown and the Join unlock. */
  minutesUntilStart: number;
  /** Join unlocks this many minutes before the session. */
  joinUnlocksMinutesBefore: number;
  agenda: string[];
  attendees: { live: number; total: number };
  /** Completion rule differs per stage — attendance vs watched. */
  completionRule: string;
  /** Recording only: the lines its player captions, as on a Video topic. None: no caption. */
  transcript?: TranscriptCue[];
}

export function getViltSession(topic: FlatTopic): ViltSession {
  const isRecording = topic.type === "VILT-Recording";
  const own = ownContent(topic);
  if (own) return { ...plainSession(topic, own), ...own.sessions?.[topic.id] };
  if (isRecording) {
    return {
      stage: "recording",
      title: topic.title,
      whenLabel: "Recorded Tue 15 Jul · 3:00 PM WEST",
      durationLabel: topic.duration,
      host: "Dr. Marta Silva",
      platform: "Zoom",
      minutesUntilStart: 0,
      joinUnlocksMinutesBefore: 15,
      agenda: [
        "Gauge R&R walkthrough",
        "Common measurement pitfalls",
        "Open Q&A from the cohort",
      ],
      attendees: { live: 0, total: 30 },
      completionRule: "Completes automatically once you have watched 90%.",
      // 10 Oct 2026: the recording has a transcript of its own, so its player is captioned.
      transcript: [
        { ts: "0:00", text: "Welcome, everyone. Today is all questions on measurement systems." },
        { ts: "3:40", text: "First, the Gauge R&R study: ten parts, three operators, two trials." },
        { ts: "11:15", text: "Repeatability is the gauge itself; reproducibility is the operators." },
        { ts: "19:30", text: "Under 10% of total variation the system is fine; over 30% it is not." },
        { ts: "27:45", text: "A common pitfall: picking parts that do not span the process range." },
        { ts: "36:10", text: "Another one: operators who know which part they are measuring." },
        { ts: "44:20", text: "On to your questions. Carlos asks what to do with attribute data." },
        { ts: "53:05", text: "To close: fix the measurement system before you trust the baseline." },
      ],
    };
  }
  return {
    stage: "pre-live",
    title: topic.title,
    whenLabel: "Thu 24 Jul · 3:00–4:00 PM WEST",
    durationLabel: "60 min",
    host: "Dr. Marta Silva",
    platform: "Zoom",
    minutesUntilStart: 12,
    joinUnlocksMinutesBefore: 15,
    agenda: [
      "Bring one process from your own work",
      "Live DMAIC framing in breakout groups",
      "Feedback round with the cohort",
    ],
    attendees: { live: 24, total: 30 },
    completionRule: "Attend live (join + at least 50% of the session) or watch the recording to 90%.",
  };
}

/* ----------------------------------------------------------------- Lab --- */

/** The download lab: a notebook the learner runs on their own machine. */
export interface DownloadLabContent {
  kind: "download";
  intro: string;
  /** What the learner needs before starting. */
  prerequisites: string[];
  steps: string[];
  files: { name: string; kind: "notebook" | "pdf" | "data"; size: string }[];
  estimatedMinutes: number;
  /**
   * The browser sandbox SkillUp offers for the course (Services, "Python sandbox"): the notebook
   * and data open there with nothing to install. When set, it is the lab's first way in and the
   * local setup is the alternative (Nelson, 21 Oct 2026).
   */
  sandbox?: { name: string; note: string };
}

/**
 * The partner lab (lab-third-party-platforms.md): it runs on the partner's own platform
 * and the learner leaves ours to do it. What differs per partner is what comes back.
 *
 * - Google is an LTI component (`lti_consumer`) with a score: the topic completes when
 *   Google sends the score, so there is no manual action.
 * - Microsoft is a link in a Text component: nothing comes back, so the learner marks
 *   the topic complete.
 */
export interface PartnerLabContent {
  kind: "partner";
  partner: "google" | "microsoft";
  /** DS `Provider-Partner Badge` on the launch card. */
  provider: "Google Cloud" | "Microsoft";
  /** The partner's lab platform, as the learner knows it. */
  platform: string;
  /** The launch button, as on the Lab screens of 12 Oct 2026. */
  launchLabel: string;
  /** The line under the title on the launch card: where the lab opens and what it shares. */
  cardLine: string;
  /**
   * True when the lab's component can be set to open inside the page. Two Microsoft courses do
   * today (lab-third-party-platforms.md §8); every other lab opens in a new tab.
   */
  inPage?: boolean;
  description: string;
  intro: string;
  prerequisites: string[];
  /** "How this lab works", when the lab opens in a new tab. */
  steps: [string, string, string];
  /** The note under the steps once the topic is completed. */
  afterCompletion: string;
}

export type LabContent = DownloadLabContent | PartnerLabContent;

// Nothing comes back from a partner (9 Oct 2026): no score, no completion. The learner
// completes the topic with Mark as Complete, and Next asks if they move on without it.
const PARTNER_LABS: Record<string, PartnerLabContent> = {
  "m3-t4e2": {
    kind: "partner",
    partner: "google",
    provider: "Google Cloud",
    platform: "Google Skills",
    launchLabel: "Open Lab",
    cardLine: "Google Skills · opens in a new tab · shares your username and email",
    description:
      "A hands-on lab on Google Cloud: create a virtual machine, connect to it and deploy a web server.",
    intro:
      "This lab runs on Google Skills, Google's own lab platform. You sign in with a Google account and work in a real Google Cloud project.",
    prerequisites: [
      "A Google account, to sign in to Google Skills and accept its terms",
      "A desktop or laptop with Chrome: Google doesn't recommend phones or tablets for its labs",
      "Time to finish in one sitting: some labs are timed and close by themselves",
    ],
    steps: [
      "Open the lab. It starts in a new tab and this page stays open.",
      "Sign in to Google Skills, start the lab and follow its instructions.",
      "Come back to this page and select Mark as Complete.",
    ],
    afterCompletion: "Open it whenever you want to practice. The topic stays complete.",
  },
  "m3-t4e3": {
    kind: "partner",
    partner: "microsoft",
    provider: "Microsoft",
    platform: "Microsoft Learn",
    launchLabel: "Open on Microsoft Learn",
    cardLine: "Microsoft Learn · opens in a new tab",
    inPage: true,
    description:
      "A Microsoft Learn module with hands-on exercises on Azure Service Bus and Queue Storage.",
    intro:
      "This lab is a module on Microsoft Learn. You read the units and do the exercises on Microsoft's site, then come back here to complete the topic.",
    prerequisites: [
      "A Microsoft account, to sign in to Microsoft Learn and save your progress there",
      "A desktop or laptop is recommended for the exercises",
      "About 50 minutes",
    ],
    steps: [
      "Open the module. It starts in a new tab and this page stays open.",
      "Work through the units and exercises on Microsoft Learn.",
      "Come back to this page and select Mark as Complete.",
    ],
    afterCompletion:
      "Open the module on Microsoft Learn whenever you want to review it. The topic stays complete.",
  },
};

/**
 * A download Lab is authored as an HTML block plus downloadable assets — the learner
 * runs it offline in their own Jupyter install, so there is no grading and
 * completion is manual. That is why it is not an Activity (SCORM).
 */
export function getLab(topic: FlatTopic): LabContent {
  const partner = PARTNER_LABS[topic.id];
  if (partner) return partner;
  const own = ownContent(topic);
  if (own) return own.labs?.[topic.id] ?? plainLab(topic);
  return {
    kind: "download",
    intro:
      "In this lab you'll run pre-written Python against a sample process dataset to calculate capability indices and spot the drivers of variation. Everything runs locally and nothing is submitted.",
    prerequisites: [
      "Python 3.10+ with Jupyter Notebook installed",
      "pandas and matplotlib available in your environment",
    ],
    steps: [
      "Download the notebook and the dataset below.",
      "Place both files in the same folder and open the notebook in Jupyter.",
      "Run each cell in order; the comments explain what to expect.",
      "Compare your Cp / Cpk output against the worked example in the PDF.",
    ],
    files: [
      { name: "process_capability_lab.ipynb", kind: "notebook", size: "24 KB" },
      { name: "sample_process_data.csv", kind: "data", size: "112 KB" },
      { name: "Lab_instructions.pdf", kind: "pdf", size: "1.2 MB" },
    ],
    estimatedMinutes: 45,
  };
}

/** The partner lab behind a topic, or null for every other topic (download labs included). */
export function getPartnerLab(topic: FlatTopic): PartnerLabContent | null {
  return PARTNER_LABS[topic.id] ?? null;
}

/**
 * A video or podcast whose playback the platform measures: it completes by itself once 90% of
 * it has been played, in one session or across sessions (BR-01, P1-46; `lib/playback/coverage`).
 * In the prototype that is every video and podcast (a missing duration falls back to 200 s, so the
 * duration check only guards a zero), since the simulated players report the time played. A
 * topic can say otherwise with `playbackMeasurable: false`: Six Sigma's m3-t2 "The define phase"
 * does, so the player demos Figma Video Row 8 (4947:25439: Mark as Complete on a video, and Next
 * asks; Nelson's SKO match review, 28 Oct 2026).
 */
export function isPlaybackMeasured(topic: FlatTopic): boolean {
  const family = topicFamily(topic.type);
  return (
    (family === "video" || family === "podcast") &&
    topic.playbackMeasurable !== false &&
    // A YouTube embed plays in YouTube's own player: we never see what was watched (row 9).
    !topic.youtube?.embed &&
    getMediaSeconds(topic) > 0
  );
}

/**
 * Topics the platform cannot measure (lab-third-party-platforms.md §4): a Reading, a Lesson Page,
 * an Activity, a lab the learner downloads and a partner lab that sends nothing back. They keep
 * their Mark as Complete button, and Next asks the learner whether they have completed the topic
 * when they move on without it.
 *
 * A Video or Podcast is in the list only when its playback cannot be measured (BR-01: "as
 * Reading"). Measured, it completes by itself at 90% played, with no Mark as Complete and no
 * question on Next (Nelson, 21 Oct 2026). See `isPlaybackMeasured`.
 *
 * Left out: the types with their own submission (quiz, assignment, ORA) and VILT (attendance).
 */
export function completesByHand(topic: FlatTopic): boolean {
  const family = topicFamily(topic.type);
  return (
    family === "lab" ||
    family === "reading" ||
    family === "lessonPage" ||
    // A SCORM package reports its own completion and score (the Open edX SCORM XBlock), so only an
    // activity authored as plain HTML is completed by hand (Figma Activity Row A; 28 Oct 2026).
    // A package that never reports (Activity card C1) falls back to the same rule.
    (family === "activity" &&
      (getActivity(topic).kind !== "scorm" || getActivity(topic).reportsCompletion === false)) ||
    ((family === "video" || family === "podcast") && !isPlaybackMeasured(topic))
  );
}

/** The word the completion question uses for the topic: "Have you finished this lab?" */
export function completionNoun(topic: FlatTopic): string {
  switch (topicFamily(topic.type)) {
    case "lab":
      return "lab";
    case "lessonPage":
      return "lesson";
    case "activity":
      return "activity";
    case "video":
      return "video";
    case "podcast":
      return "podcast";
    default:
      return "reading";
  }
}

/** Why Next has to ask, in one sentence for the dialog (copy by Navdeep, 12 Oct 2026). */
export function completionReason(topic: FlatTopic): string {
  const noun = completionNoun(topic);
  const where = getPartnerLab(topic)?.platform ?? `this ${noun}`;
  return `Your progress on ${where} isn't tracked automatically. Please confirm whether you've completed this ${noun}.`;
}

/* ------------------------------------------------------------- Podcast --- */

export interface PodcastContent {
  host: string;
  guest?: string;
  episodeLabel: string;
  summary: string;
  chapters: { ts: string; label: string }[];
  /** Length of the episode, from the topic's `duration`. */
  durationSeconds: number;
}

/** Podcast uses an audio asset — same player chrome as Video, audio surface. */
export function getPodcast(topic: FlatTopic): PodcastContent {
  const durationSeconds = getMediaSeconds(topic);
  const own = ownContent(topic);
  if (own) return { ...(own.podcasts?.[topic.id] ?? plainPodcast(topic, own, durationSeconds)), durationSeconds };
  return {
    durationSeconds,
    host: "Dr. Marta Silva",
    guest: "Ana Ferreira, Head of Quality at Northwind",
    episodeLabel: "Episode 4",
    summary:
      "A conversation about what actually changes on the shop floor when a Six Sigma program lands, and the three mistakes that stall most rollouts in the first ninety days.",
    chapters: [
      { ts: "0:00", label: "Why most programs stall early" },
      { ts: "4:12", label: "Getting operators to trust the data" },
      { ts: "11:40", label: "Choosing the first project" },
      { ts: "18:05", label: "What good sponsorship looks like" },
    ],
  };
}

/* ----------------------------------------------------------------- ORA --- */

/**
 * Open Response Assessment, as SkillUp runs it (production, checked 16 Dec 2026): most ORAs are
 * Staff only; the Final Projects are Peer + Staff, with several written prompts (one rubric
 * criterion each), the text response required and an optional file (the "PDF and images"
 * preset). The other Studio templates run through the Demo control (`oraFlow`, ORA_FLOW_STEPS).
 * No Learner Training step. Open edX shows each step's due date; SkillUp leaves the Studio default
 * (ORA_DEFAULT_DUE), which the accordion shows as Open edX does. `requiredReviews` is the peer
 * reviews the learner gives (and, in the demo, the reviews they wait for); `overallCommentPrompt`
 * heads the comment of the self and peer rubric forms.
 */
export type OraStep = "response" | "self" | "peer" | "grade";

/** Who assesses the response, in Open edX order. Staff, when present, always sets the grade. */
export type OraAssessment = "self" | "peer" | "staff";

/**
 * The assessment steps of each Studio ORA template (Open edX "Assessment steps"). SkillUp uses
 * Staff only (about 90% of ORAs), Peer + Staff (the Final Projects; Studio has no template for it,
 * the course team ticks both steps) and Self only (some courses). The rest are available in Studio
 * and not used by SkillUp today.
 */
export const ORA_FLOW_STEPS: Record<
  "staff" | "peer-staff" | "peer" | "self" | "self-peer" | "self-staff",
  OraAssessment[]
> = {
  staff: ["staff"],
  "peer-staff": ["peer", "staff"],
  peer: ["peer"],
  self: ["self"],
  "self-peer": ["self", "peer"],
  "self-staff": ["self", "staff"],
};

/**
 * Who sets the grade (Open edX grading rules): staff overrides everything; with peer and self,
 * only the peer score counts (median per criterion); self counts only when it is the only step.
 */
export function oraGrader(steps: OraAssessment[]): OraAssessment {
  if (steps.includes("staff")) return "staff";
  if (steps.includes("peer")) return "peer";
  return "self";
}

export interface OraCriterion {
  id: string;
  label: string;
  maxPoints: number;
  options: { points: number; label: string }[];
}

/** Studio's three choices for the text response and for file uploads. */
export type OraResponseRule = "required" | "optional" | "none";

/** One prompt of the ORA, with its own answer box. */
export interface OraPrompt {
  title: string;
  text: string;
}

/** Studio's "PDF and images" file-type preset, what SkillUp's ORAs accept (16 Dec 2026). */
export const ORA_PDF_AND_IMAGES = [".pdf", ".gif", ".jpg", ".jpeg", ".jfif", ".pjpeg", ".pjp", ".png"];

/** The Studio default due date of every ORA step, which SkillUp leaves as is. */
export const ORA_DEFAULT_DUE = "Jan 1, 2029";

export interface OraContent {
  brief: string;
  deliverable: string;
  dueLabel: string;
  requiredReviews: number;
  acceptedTypes: string[];
  criteria: OraCriterion[];
  /** Overall comment prompt of the self and peer rubric forms. */
  overallCommentPrompt: string;
  /** The prompts; default one per rubric criterion, as in SkillUp's Final Projects. */
  prompts?: OraPrompt[];
  /** Text response: SkillUp sets Required. */
  textResponse?: OraResponseRule;
  /** File upload: SkillUp sets Optional. */
  fileUpload?: OraResponseRule;
  /** The Text component above the ORA, when the course writes its own (see getOraInstructions). */
  instructions?: OraInstructionSection[];
}

/**
 * The instructions SkillUp puts in a Text (HTML) component above the ORA, in the same unit
 * (Nelson, 18 Dec 2026): overview, how to, steps, extra information. The unit keeps the ORA's
 * icon, because Open edX ranks problem (ORA's icon_class) above other (Text). Demo copy only.
 */
export interface OraInstructionSection {
  id: string;
  title: string;
  body: string[];
  steps?: string[];
  /** A bullet list after the body. */
  bullets?: string[];
  /** Sub-sections with their own heading and bullet list (e.g. one per exercise). */
  groups?: { title: string; items: string[] }[];
  /** Paragraphs after the lists. */
  after?: string[];
}

export function getOraInstructions(ora: OraContent): OraInstructionSection[] {
  if (ora.instructions) return ora.instructions;
  const { prompts, fileUpload } = oraResponse(ora);
  return [
    {
      id: "overview",
      title: "Overview",
      // Not the ORA's own brief: the project repeats that above the prompts.
      body: [
        "This project puts the module into practice. You apply what you learned to a process you know, and the course team grades it against the rubric.",
        "Plan about an hour. You can leave and come back: your answers save as you type.",
      ],
    },
    {
      id: "steps",
      title: "Steps",
      body: [],
      steps: [
        "Read the rubric in the project. It shows the points for each criterion.",
        `Answer the ${prompts.length} prompts, one box each. Your work saves as you type.`,
        fileUpload === "none"
          ? "Check your answers against the rubric."
          : "Upload your file if you have one, and add a short description of it.",
        "Submit your response. You cannot edit it after you submit.",
      ],
    },
    {
      id: "submit",
      title: "What to submit",
      body: [
        ora.deliverable,
        `Accepted files: ${ora.acceptedTypes.join(" ")}.`,
      ],
    },
    {
      id: "more",
      title: "Additional information",
      body: [
        "Use a process from your own work or a made-up one. Leave out names and any confidential data.",
        "Questions about the project? Ask in the course discussion.",
      ],
    },
  ];
}

/** The response settings with SkillUp's defaults filled in. */
export function oraResponse(ora: OraContent): {
  prompts: OraPrompt[];
  textResponse: OraResponseRule;
  fileUpload: OraResponseRule;
} {
  return {
    prompts:
      ora.prompts ??
      ora.criteria.map((c, i) => ({
        title: `Prompt ${i + 1}`,
        text: `${c.label.replace(/^Task \d+ · /, "")} (${c.maxPoints} pts)`,
      })),
    textResponse: ora.textResponse ?? "required",
    fileUpload: ora.fileUpload ?? "optional",
  };
}

export function getOra(topic: FlatTopic): OraContent {
  const own = ownContent(topic);
  if (own) return own.ora[topic.id] ?? plainOra(topic);
  return {
    brief:
      "Define a control plan for a process of your choice. Identify the critical-to-quality characteristics, the metrics you'll monitor, the control limits, and the response plan when a measurement falls out of range.",
    deliverable:
      "Submit your plan as a PDF or DOCX, 1–2 pages, including at least one control chart sketch.",
    dueLabel: "Due 25 Oct 2026",
    requiredReviews: 1,
    acceptedTypes: ORA_PDF_AND_IMAGES,
    overallCommentPrompt: "What should the learner keep, and what should they change?",
    criteria: [
      {
        id: "c1",
        label: "Task 1 · Identify the CTQ characteristics",
        maxPoints: 3,
        options: [
          { points: 3, label: "All CTQs identified and traced to a customer need" },
          { points: 2, label: "Most CTQs identified, tracing is partial" },
          { points: 0, label: "Not attempted or incorrect" },
        ],
      },
      {
        id: "c2",
        label: "Task 2 · Define the metrics and control limits",
        maxPoints: 6,
        options: [
          { points: 6, label: "Metrics and limits are specific, measurable and justified" },
          { points: 4, label: "Metrics defined, limits weakly justified" },
          { points: 2, label: "Metrics present but no limits" },
          { points: 0, label: "Not attempted" },
        ],
      },
      {
        id: "c3",
        label: "Task 3 · Include a control chart",
        maxPoints: 5,
        options: [
          { points: 5, label: "Correct chart type with limits drawn and labeled" },
          { points: 3, label: "Chart present but limits missing or mislabeled" },
          { points: 0, label: "No chart" },
        ],
      },
      {
        id: "c4",
        label: "Task 4 · Define the response plan",
        maxPoints: 6,
        options: [
          { points: 6, label: "Clear owner, trigger and action for each out-of-range case" },
          { points: 4, label: "Actions defined but ownership unclear" },
          { points: 2, label: "Vague or generic response plan" },
          { points: 0, label: "Not attempted" },
        ],
      },
    ],
  };
}

export function oraMaxPoints(content: OraContent): number {
  return content.criteria.reduce((sum, c) => sum + c.maxPoints, 0);
}

/* --------------------------------------------------- Graded assignment --- */

/** The brief of a Graded Assignment (a file submission): a paragraph and its short list. */
export interface AssignmentBrief {
  brief: string;
  requirements: string[];
}

export function getAssignmentBrief(topic: FlatTopic): AssignmentBrief {
  const own = ownContent(topic);
  if (own) return own.assignments[topic.id] ?? plainAssignmentBrief(topic);
  return {
    brief:
      "Define a control plan for a process of your choice. Identify the critical-to-quality characteristics, the metrics you’ll monitor, the control limits, and the response plan when a measurement falls out of range. Submit your plan as a PDF or DOCX.",
    requirements: ["1–2 pages", "Include at least one control chart sketch", "Counts toward your final grade"],
  };
}

/* --------------------------------------------------------- Lesson Page --- */

/**
 * A Lesson Page is a topic composed of several assets stacked vertically —
 * exactly how an Open edX unit already works ("A unit can contain one or more
 * components"). Two things follow:
 *
 *  1. ANY topic can carry extra blocks: a Video topic often has an intro and a
 *     recap around the player. The renderer must handle that regardless of type.
 *  2. When there is no dominant asset, the topic is authored as a Lesson Page
 *     so it isn't mislabelled as "Video" in the outline.
 */
export type LessonBlock =
  | { kind: "text"; heading?: string; paragraphs: string[] }
  // youtubeId: a YouTube embed pasted into the same Text component (decision 041): YouTube's own
  // player, never measured, no transcript.
  | { kind: "video"; title: string; durationLabel: string; transcript?: TranscriptCue[]; youtubeId?: string }
  | { kind: "image"; caption: string; alt: string }
  | { kind: "file"; name: string; fileKind: "pdf" | "doc" | "data"; size: string }
  | { kind: "callout"; tone: "info" | "warning"; title: string; body: string }
  | { kind: "knowledge-check"; question: string; options: QuizOption[] };

export interface LessonPageContent {
  intro?: string;
  blocks: LessonBlock[];
}

export function getLessonPage(topic: FlatTopic): LessonPageContent {
  const own = ownContent(topic);
  if (own) return own.lessonPages?.[topic.id] ?? plainLessonPage(topic);
  return {
    intro:
      "This page pulls together everything you need on control charts: the theory, a worked example, the template you'll use, and a quick check before you move on.",
    blocks: [
      {
        kind: "text",
        heading: "Why control charts matter",
        paragraphs: [
          "A control chart separates the variation that is inherent to a process from the variation that signals something has changed. Without that distinction, teams react to noise and make the process worse.",
          "The chart itself is simple: a center line at the process mean, and control limits three standard deviations either side. What takes practice is reading it.",
        ],
      },
      {
        kind: "video",
        title: "Reading a control chart in 4 minutes",
        durationLabel: "4m 12s",
        // 10 Oct 2026: the embedded video has a transcript of its own, so its player is captioned.
        transcript: [
          { ts: "0:00", text: "A control chart answers one question: has the process changed?" },
          { ts: "0:28", text: "Start with the center line. It is the mean of the process." },
          { ts: "0:58", text: "The control limits sit three standard deviations either side." },
          { ts: "1:32", text: "Points that bounce around inside the limits are common-cause noise." },
          { ts: "2:06", text: "One point beyond a limit is a signal. Look for what changed." },
          { ts: "2:44", text: "Seven points in a row on one side mean the average has shifted." },
          { ts: "3:25", text: "Remember: the limits come from the process, not from the customer." },
        ],
      },
      {
        kind: "image",
        caption: "An in-control process (left) versus one showing a shift in the mean (right).",
        alt: "Two control charts side by side, the second showing seven consecutive points above the center line",
      },
      {
        kind: "callout",
        tone: "warning",
        title: "The most common mistake",
        body: "Control limits are not specification limits. Limits come from the process itself; specs come from the customer. Plotting specs on a control chart hides real signals.",
      },
      {
        kind: "text",
        heading: "The rules you'll actually use",
        paragraphs: [
          "Most teams need only three: a single point beyond the limits, seven consecutive points on one side of the center line, and a run of seven rising or falling. Each points to a different kind of cause.",
        ],
      },
      {
        kind: "file",
        name: "Control_chart_template.xlsx",
        fileKind: "data",
        size: "48 KB",
      },
      {
        kind: "knowledge-check",
        question: "Seven consecutive points above the center line most likely indicates…",
        options: [
          {
            id: "a",
            label: "Normal random variation",
            feedback: "A run that long is very unlikely by chance. It is a signal, not noise.",
          },
          {
            id: "b",
            label: "A shift in the process mean",
            correct: true,
            feedback: "Correct. A sustained run on one side points to a shift with an assignable cause.",
          },
          {
            id: "c",
            label: "That the control limits are too wide",
            feedback: "Wide limits would make signals harder to see, not create a sustained run.",
          },
        ],
      },
    ],
  };
}

/* ------------------------------------------- Courses with their own content --- */

/*
 * What a platform course with its own outline says in place of the Six Sigma sample is
 * written in its folder (lib/courses/<slug>/content.ts, shape `CourseContent` in
 * lib/courses/types). Every topic of such a course that has no body there gets the plain
 * wording below, which names no subject.
 */

const OWN_CONTENT: Record<string, CourseContent> = Object.fromEntries(
  COURSES.map((c) => [c.outline.slug, c.content]),
);

/** The content of the topic's course, when that course has its own; undefined for the sample courses. */
function ownContent(topic: FlatTopic): CourseContent | undefined {
  return OWN_CONTENT[getCourseForTopic(topic.id).slug];
}

/* Plain wording for the topics of those courses that have no body of their own. */

function plainTranscript(subject: string, mod: string): string[] {
  return [
    `Welcome back. In this lesson we work through ${subject} and where it fits within ${mod}.`,
    `Let's start with why it matters, and with what tends to go wrong when this step is skipped.`,
    `Here's the core idea in plain terms, before we look at how it works in practice.`,
    `Put simply: decide what you want to change, check where things stand today, then act on what you find.`,
    `A common mistake is to rush to the result. We'll slow down and look at the decisions behind it.`,
    `Each of those decisions has a reason. If you can say the reason out loud, you understand the step.`,
    `Let's walk through a short example, so you can see each step before you try it yourself.`,
    `Start with the situation as it is. Write down what you see, before you write down what you think.`,
    `Then pick the one part that matters most. Trying to fix everything at once usually fixes nothing.`,
    `Now make one change, and look again. Did it move what you expected it to move?`,
    `If it did, keep it and note why. If it didn't, that is useful too: you have ruled something out.`,
    `Pause here if you want to take a note. The next part builds on this example.`,
    `A question that often comes up: how do you know when you have done enough?`,
    `Stop when one more check would not change what you decide. Past that point, you are only collecting.`,
    `Let's recap. Know what you want to change, look before you act, and change one thing at a time.`,
    `The activity after this video gives you a short case to try it on. Take your time with the first step.`,
    `That's the essence of ${subject}. The next topic builds on it, so note anything you want to revisit.`,
  ];
}

function plainArticle(topic: FlatTopic): Omit<ArticleContent, "byline"> {
  return {
    lede: `${topic.title} is part of ${topic.moduleTitle}. This reading sets out the main ideas and how to use them in the work that follows.`,
    sections: [
      {
        heading: "Why it matters",
        paragraphs: [
          "This topic is here because the later work depends on it. The practice tasks and the graded work of this module assume you can apply it, not only define it.",
          "Read it once for the overall argument, then go back to the parts you would have done differently.",
        ],
      },
      {
        heading: "How to use it",
        paragraphs: [
          "Take one example from your own work and try each idea on it as you read. An idea you have applied once is easier to recall than one you have only read.",
          "Keep a short note of what changed in your example. You can reuse it in the next assignment.",
        ],
      },
    ],
    pullQuote: {
      text: "An idea you have applied once is easier to recall than one you have only read.",
      attribution: "Course notes",
    },
    takeaways: [
      "Read for the decisions each idea helps you make.",
      "Try each idea on one example from your own work.",
      "Note what changed, and bring it to the next assignment.",
    ],
  };
}

const PLAIN_ACTIVITY_STEPS: ActivityContent["steps"] = [
  { title: "Read the task", detail: "Open the worksheet in the Downloads tab and read the task and the example." },
  { title: "Do a first pass", detail: "Work through the task once, without stopping to polish." },
  { title: "Compare with the example", detail: "Check your result against the worked example and note where it differs." },
  { title: "Note one change", detail: "Write down the one thing you would do differently next time." },
];

const PLAIN_DISCUSSION_THREADS: DiscussionThread[] = [
  {
    author: "Carlos M.",
    timestamp: "2 hours ago",
    content:
      "The example in this topic helped. I tried it on my own project and my first version was too broad; narrowing it to one audience fixed it.",
    replies: 3,
    upvotes: 12,
  },
  {
    author: "Aisha R.",
    timestamp: "Yesterday",
    content: "Useful to see the reasoning and not only the result. I am keeping the checklist from this one.",
    replies: 1,
    upvotes: 8,
  },
];

function plainAssignmentBrief(topic: FlatTopic): AssignmentBrief {
  return {
    brief: `Complete the task set out in “${topic.title}” and submit your work as a PDF or DOCX. The full brief and the submission template are in the Downloads tab.`,
    requirements: ["1–2 pages", "Use the submission template", "Counts toward your final grade"],
  };
}

function plainOra(topic: FlatTopic): OraContent {
  return {
    brief: `Complete “${topic.title}” as set out in the project brief in the Downloads tab, then submit it for your mentor to grade on the rubric.`,
    deliverable: "Submit a PDF or DOCX. Say what you decided and why, not only what you made.",
    dueLabel: "Due date on the Dates tab",
    requiredReviews: 1,
    acceptedTypes: [".pdf", ".docx", ".png", ".jpg"],
    overallCommentPrompt: "What should the learner keep, and what should they change?",
    criteria: [
      {
        id: "c1",
        label: "Task 1 · Meet the brief",
        maxPoints: 6,
        options: [
          { points: 6, label: "Every part of the brief is covered" },
          { points: 4, label: "Most of the brief is covered" },
          { points: 2, label: "Parts of the brief are missing" },
          { points: 0, label: "Not attempted" },
        ],
      },
      {
        id: "c2",
        label: "Task 2 · Support the decisions",
        maxPoints: 5,
        options: [
          { points: 5, label: "Each decision is explained and supported" },
          { points: 3, label: "Decisions are stated but not supported" },
          { points: 0, label: "No reasoning given" },
        ],
      },
      {
        id: "c3",
        label: "Task 3 · Present the work clearly",
        maxPoints: 5,
        options: [
          { points: 5, label: "Clear structure, easy to follow" },
          { points: 3, label: "Complete but hard to follow" },
          { points: 0, label: "Not attempted" },
        ],
      },
      {
        id: "c4",
        label: "Task 4 · Say what you would change",
        maxPoints: 4,
        options: [
          { points: 4, label: "A specific change, with the reason for it" },
          { points: 2, label: "A general remark" },
          { points: 0, label: "Not attempted" },
        ],
      },
    ],
  };
}

/** "30 min approx." → 30, for the badge of a lab. */
const minutesOf = (topic: FlatTopic) => Math.max(1, Math.round(getMediaSeconds(topic) / 60));

function plainLab(topic: FlatTopic): DownloadLabContent {
  return {
    kind: "download",
    intro: `In this lab you work through “${topic.title}” on your own machine, with the lab files. Nothing is submitted and it isn't graded.`,
    prerequisites: ["A desktop or laptop", "The lab files, saved in one folder"],
    steps: [
      "Download the lab files.",
      "Read the instructions once before you start.",
      "Work through the tasks in order and keep your results.",
      "Compare your results with the worked example at the end of the instructions.",
    ],
    files: [
      { name: "lab-instructions.pdf", kind: "pdf", size: "240 KB" },
      { name: "lab-files.zip", kind: "data", size: "96 KB" },
    ],
    estimatedMinutes: minutesOf(topic),
  };
}

function plainPodcast(topic: FlatTopic, own: CourseContent, seconds: number): Omit<PodcastContent, "durationSeconds"> {
  const at = (share: number) => {
    const s = Math.floor(seconds * share);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };
  return {
    host: own.byline.author,
    episodeLabel: "Audio episode",
    summary: `A conversation about “${topic.title}”: why it matters in ${topic.moduleTitle}, an example from practice and what to take from it into the work that follows.`,
    chapters: [
      { ts: at(0), label: "Introduction" },
      { ts: at(0.2), label: "The main idea" },
      { ts: at(0.55), label: "An example from practice" },
      { ts: at(0.85), label: "What to take away" },
    ],
  };
}

function plainLessonPage(topic: FlatTopic): LessonPageContent {
  return {
    intro: `This page brings together what you need on “${topic.title}”: the main ideas, a point to watch and the notes to keep.`,
    blocks: [
      {
        kind: "text",
        heading: "Why it matters",
        paragraphs: [
          `This topic is part of ${topic.moduleTitle}. The practice tasks and the graded work of this module assume you can apply it, not only define it.`,
          "Read the page once from top to bottom, then go back to the parts you would have done differently.",
        ],
      },
      {
        kind: "callout",
        tone: "info",
        title: "Before you move on",
        body: "Try each idea on one example from your own work. An idea you have applied once is easier to recall than one you have only read.",
      },
      {
        kind: "text",
        heading: "How to use it",
        paragraphs: ["Keep a short note of what changed in your example. You can reuse it in the next assignment."],
      },
      { kind: "file", name: "lesson-notes.pdf", fileKind: "pdf", size: "120 KB" },
    ],
  };
}

function plainSession(topic: FlatTopic, own: CourseContent): ViltSession {
  const shared = {
    title: topic.title,
    host: own.byline.author,
    platform: "Zoom" as const,
    joinUnlocksMinutesBefore: 15,
  };
  if (topic.type === "VILT-Recording") {
    return {
      ...shared,
      stage: "recording",
      whenLabel: "Recorded last week",
      durationLabel: topic.duration,
      minutesUntilStart: 0,
      agenda: ["Recap of the module so far", "A worked example", "Open Q&A from the cohort"],
      attendees: { live: 0, total: 30 },
      completionRule: "Completes automatically once you have watched 90%.",
    };
  }
  return {
    ...shared,
    stage: "pre-live",
    whenLabel: "Today · 3:00 PM–4:00 PM, your time",
    durationLabel: "60 min",
    minutesUntilStart: 12,
    agenda: ["Bring one example from your own work", "Work on it in breakout groups", "Feedback round with the cohort"],
    attendees: { live: 24, total: 30 },
    completionRule: "Attend live (join + at least 50% of the session) or watch the recording to 90%.",
  };
}

/* ---- SkillUp example: real content (Nelson authorised it in the public repo, 18 Dec 2026) ---- */

const PDM151_EXERCISES: { title: string; items: string[]; upload: string; points: number }[] = [
  {
    title: "Exercise 1: Develop a Beta Plan (11 Points)",
    points: 11,
    items: [
      "Define testing purpose, intended results and testing roles and responsibilities (2 points)",
      "Describe tester recruitment and notification methods (1 point)",
      "Describe two or more testing objectives (2 points)",
      "Define test management logistics to include testing locations (1 point)",
      "Address communications planning methods (1 point)",
      "Define testing costs and schedules (2 points)",
      "Define beta testing KPI’s (2 points)",
    ],
    upload: "Upload the Lab Beta Plan Format.pdf",
  },
  {
    title: "Exercise 2: Develop a Launch Plan (12 Points)",
    points: 12,
    items: [
      "Describe the launch strategy with objectives (1 point)",
      "Define marketing strategies (4 points)",
      "Describe advertising, demand generation, and public relations activities (3 points)",
      "Summarize desired industry analyst and review criteria and planned events to support the product launch (2 points)",
      "Define launch schedules and costs (2 points)",
    ],
    upload: "Upload the Lab Launch Plan Format.pdf.",
  },
  {
    title: "Exercise 3: Develop a Demand Generation Plan (12 Points)",
    points: 12,
    items: [
      "Outline marketing campaign objectives and demand generation budget and resource requirements (2 points)",
      "Highlight current market trends, a primary marketing theme and market segments to be targeted (3 points)",
      "Define advertising and promotion tactics and demand generation campaign milestones (3 points)",
      "Identify organizations and key influencers the campaign will try to engage (2 points)",
      "Identify campaign effectiveness metrics that will be tracked and the demand generation planning lead (2 points)",
    ],
    upload: "Upload Lab Demand Generation Plan Format.pdf",
  },
  {
    title: "Exercise 4: Develop an End-of-Life (EOL) Plan (14 Points)",
    points: 14,
    items: [
      "Identify the product and rationale for retirement (2 points)",
      "Define the retirement strategy and proposed mitigation plan (2 points)",
      "List internal and external retirement impacts (4 points)",
      "Define a cost versus benefit analysis provided and plan approval (2 points)",
      "Identify retirement risks and responses (2 points)",
      "Define Critical Success Factors (CSF) to support the product retirement (2 points)",
    ],
    upload: "Upload Lab End-of-Life Planning Format.pdf",
  },
];

/**
 * A SkillUp Final Project as learners see it today (PDM151EN, Rashid's test course, read
 * 16 Dec 2026): the Text component (Overview, Grading Criteria Overview) above a Peer + Staff ORA
 * with one prompt per exercise. Demo controls → ORA content → SkillUp example.
 */
export const SKILLUP_EXAMPLE_ORA: OraContent = {
  brief:
    "Enter your response to the prompt. Your work will save automatically and you can return to complete your response at any time before the due date (Monday, Jan 1, 2029 00:00 WET). After you submit your response, you cannot edit it.",
  deliverable: "One response per exercise; upload the lab format PDF for each.",
  dueLabel: ORA_DEFAULT_DUE,
  requiredReviews: 1,
  acceptedTypes: ORA_PDF_AND_IMAGES,
  overallCommentPrompt: "What should the learner keep, and what should they change?",
  criteria: PDM151_EXERCISES.map((e, i) => ({
    id: `ex${i + 1}`,
    label: e.title.replace(/ \(\d+ Points\)$/, ""),
    maxPoints: e.points,
    options: [
      { points: e.points, label: "Complete" },
      { points: Math.round(e.points / 2), label: "Partial" },
      { points: 0, label: "Missing" },
    ],
  })),
  prompts: PDM151_EXERCISES.map((e, i) => ({
    title: `Prompt ${i + 1}`,
    text: [e.title, ...e.items.map((it, j) => `${j + 1}. ${it}`), e.upload].join("\n"),
  })),
  textResponse: "required",
  fileUpload: "optional",
  instructions: [
    {
      id: "overview",
      title: "Overview",
      body: [
        "Let’s Work Together (LWT) LLC has a new product concept that was approved for development and launch.",
        "You and your team will review a Product Concept Document and additional clarifying information and develop the following deliverables.",
      ],
      bullets: [
        "A Beta Plan: The Beta Plan describes product testing objectives, testers, logistics, and schedules.",
        "A Launch Plan: The Launch Plan defines strategies and all activities required to support the upcoming product launch.",
        "A Demand Generation Plan: The Demand Generation Plan focuses on marketing activities to support the launch.",
        "An End-of-Life (EOL) Plan: Focus of the EOL Plan is to retire a product effectively.",
      ],
      after: ["Total Points: 49 Total Tasks: 23"],
    },
    {
      id: "grading",
      title: "Grading Criteria Overview",
      body: ["Here are the grading criteria for this project."],
      groups: PDM151_EXERCISES.map((e) => ({ title: e.title, items: e.items })),
    },
  ],
};
