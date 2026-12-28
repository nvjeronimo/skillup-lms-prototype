import * as React from "react";
import { AlertCircle, Check, RefreshCw } from "lucide-react";
import { Icon } from "@/lib/icons";
import { useLmsStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import styles from "./OraDraft.module.css";

export type DraftState = "idle" | "saving" | "saved" | "error";

/** Open edX checks every 2 s and saves once the learner has stopped typing for 2 s (edx-ora2
 *  `AUTO_SAVE_POLL_INTERVAL`, `AUTO_SAVE_WAIT`), so a save lands 2 to 4 s after the last key. */
const POLL_MS = 2000;
const WAIT_MS = 2000;

/**
 * The learner's ORA draft, saved as Open edX does: no Save button, all the prompts together, the
 * last version only. A failed save keeps the text on the page and is tried again on every check.
 * The prototype keeps the draft in the browser; the platform keeps it on the server.
 */
export function useOraDraft(topicId: string, count: number) {
  const stored = useLmsStore((s) => s.oraDrafts[topicId]);
  const submitted = useLmsStore((s) => s.oraState[topicId]?.submitted ?? false);
  const save = useLmsStore((s) => s.oraSaveDraft);
  const [answers, setAnswers] = React.useState<string[]>(() =>
    Array.from({ length: count }, (_, i) => stored?.[i] ?? ""),
  );
  const [status, setStatus] = React.useState<DraftState>(stored ? "saved" : "idle");
  const [offline, setOffline] = React.useState(false);
  // Submitting ends the draft, also when it comes before the next save.
  const dirty = !submitted && (status === "saving" || status === "error");
  const lastChange = React.useRef(0);

  React.useEffect(() => {
    if (!dirty) return;
    const timer = window.setInterval(() => {
      if (Date.now() - lastChange.current < WAIT_MS) return;
      if (offline) {
        setStatus("error");
        return;
      }
      save(topicId, answers);
      setStatus("saved");
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [dirty, offline, answers, save, topicId]);

  // The browser's own "leave this page?" question while something is not saved yet.
  React.useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const fill = (next: string[]) => {
    lastChange.current = Date.now();
    setAnswers(next);
    // An error stays on screen until a save works, as in Open edX.
    setStatus((s) => (s === "error" ? s : "saving"));
  };

  return {
    answers,
    status,
    offline,
    fill,
    change: (index: number, text: string) =>
      fill(answers.map((a, i) => (i === index ? text : a))),
    toggleOffline: () => setOffline((o) => !o),
  };
}

const COPY = {
  saving: {
    icon: RefreshCw,
    title: "Saving draft…",
    text: "You can keep typing.",
  },
  saved: {
    icon: Check,
    title: "Written response saved",
    text: "Not submitted yet. Finish it later.",
  },
  error: {
    icon: AlertCircle,
    title: "We could not save your draft",
    text: "Your text is still on this page. Keep the page open: we'll keep trying.",
  },
} as const;

/** DS `LMS / Autosave Status` (19975:538137). One per ORA, after the last prompt and before the
 *  upload, as in Open edX: it covers the written answers only, files are sent on their own. */
export function DraftStatus({ status }: { status: DraftState }) {
  const copy = status === "idle" ? null : COPY[status];

  // A failed save is pinned to the bottom edge: move the answer being typed clear of it, once when
  // the error appears and again when another answer takes the focus (`scroll-margin` in OraView).
  React.useEffect(() => {
    if (status !== "error") return;
    const clear = () => {
      const active = document.activeElement;
      if (active instanceof HTMLTextAreaElement) active.scrollIntoView({ block: "nearest" });
    };
    clear();
    document.addEventListener("focusin", clear);
    return () => document.removeEventListener("focusin", clear);
  }, [status]);

  return (
    <>
      {copy ? (
        <div className={cn(styles.status, styles[status])}>
          <span className={styles.icon}>
            <Icon icon={copy.icon} size={16} aria-hidden="true" />
          </span>
          <div className={styles.copy}>
            <p className={`sk-text-body-medium-semibold ${styles.title}`}>{copy.title}</p>
            <p className={`sk-text-body-small-medium ${styles.text}`}>{copy.text}</p>
          </div>
        </div>
      ) : (
        <p className={`sk-text-body-small-regular ${styles.text}`}>
          Your work saves automatically as you type.
        </p>
      )}
      {/* Open edX reads out the saved state and the error, never "Saving". */}
      <span role="status" className="sk-sr-only">
        {copy && status !== "saving" ? `${copy.title}. ${copy.text}` : ""}
      </span>
    </>
  );
}
