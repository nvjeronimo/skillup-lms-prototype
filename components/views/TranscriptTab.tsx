import * as React from "react";
import { ChevronDown, ChevronUp, Plus } from "lucide-react";
import { Icon } from "@/lib/icons";
import { Button } from "@/components/atoms/Button";
import { cn } from "@/lib/utils";
import { inertProps } from "@/lib/inert";
import { MOTION_MS } from "@/lib/motion/tokens";
import { useExitTransition, useFrozenWhileClosed } from "@/lib/useExitTransition";
import { TranscriptLine } from "@/components/molecules/TranscriptLine";
import { ContentFeedback } from "@/components/molecules/ContentFeedback";
import { InlineAlert } from "@/components/atoms/InlineAlert";
import { useLmsStore } from "@/lib/store";
import { useBreakpoint } from "@/lib/useBreakpoint";
import { CONTENT_BLEED, CONTENT_PX } from "./contentPadding";
import { getTopic } from "@/lib/data";
import { getTranscript } from "@/lib/content";
import { scrollBehavior, tsToSeconds } from "@/lib/utils";
import { track } from "@/lib/analytics";
import { TopicEndActionContext } from "@/lib/topicEndAction";
import { TRANSCRIPT_FOLLOW_PAUSE_MS, isOutOfView, isScrollKey } from "@/lib/motion/feedback";
import styles from "./TranscriptTab.module.css";

/** The nearest ancestor that scrolls vertically, or null for the page itself. */
function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const { overflowY } = window.getComputedStyle(p);
    if ((overflowY === "auto" || overflowY === "scroll") && p.scrollHeight > p.clientHeight)
      return p;
  }
  return null;
}

/**
 * The part of the scroll box the learner can read: below the sticky video band when the
 * transcript sits under the player (PlayerShell's `data-video-band`), else the whole box.
 */
function readableSpan(box: HTMLElement) {
  const r = box.getBoundingClientRect();
  const band = box.querySelector<HTMLElement>("[data-video-band]");
  const top = band ? Math.max(r.top, band.getBoundingClientRect().bottom) : r.top;
  return { top, bottom: r.bottom };
}

/**
 * Brings the active line into the readable part of the box when it is not wholly there, a
 * third of the way down (so the next lines show under it). The box's own scroll, not
 * scrollIntoView: that ignored the sticky player and parked the line under it. With no box
 * the page is never scrolled for the transcript.
 */
function followLine(el: HTMLElement, force = false) {
  const box = scrollParent(el);
  if (!box) return;
  const view = readableSpan(box);
  const line = el.getBoundingClientRect();
  if (!force && !isOutOfView(line, view)) return;
  const target = view.top + (view.bottom - view.top) / 3;
  box.scrollBy({ top: line.top - target, behavior: scrollBehavior() });
}

export function TranscriptTab({ topicId }: { topicId: string; courseSlug?: string }) {
  const topic = getTopic(topicId);
  const transcript = topic ? getTranscript(topic) : [];
  const activeLineId = useLmsStore((s) => s.activeLineId);
  const notes = useLmsStore((s) => s.notes);
  const seekVideoTo = useLmsStore((s) => s.seekVideoTo);
  const openNoteEditor = useLmsStore((s) => s.openNoteEditor);
  const showToast = useLmsStore((s) => s.showToast);
  const [feedback, setFeedback] = React.useState<"like" | "dislike" | null>(null);
  // Mark as Complete, when the player shell shows it: it sits in the feedback row below.
  const endAction = React.useContext(TopicEndActionContext);
  // Back from YouTube (12 Nov 2026, Kirti and the tech team): an embedded YouTube video can always
  // be opened on youtube.com, and nothing is recorded there. When the learner leaves the tab and
  // comes back while the topic is not complete, the Info alert asks them to mark it complete.
  // visibilitychange, not window blur: a click into the iframe blurs the window too.
  const embedded = Boolean(topic?.youtube?.embed);
  const [backFromAway, setBackFromAway] = React.useState(false);
  React.useEffect(() => {
    setBackFromAway(false);
    if (!embedded) return;
    let left = false;
    function onVisibility() {
      if (document.hidden) left = true;
      else if (left) setBackFromAway(true);
    }
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [embedded, topicId]);
  const askToMark = backFromAway && Boolean(endAction);
  // DS Transcript Line `Device` variant: mobile stacks the active line's note pill.
  const bp = useBreakpoint();
  const lineDevice = bp === "mobile" ? "mobile" : "desktop";

  // Auto-follow the active line; pause when the user scrolls manually.
  const [following, setFollowing] = React.useState(true);
  // Direction the user scrolled away in — the "sync" icon points the opposite
  // way (the direction scrollToActive will actually move the viewport).
  const [scrollDirection, setScrollDirection] = React.useState<"up" | "down">("down");
  const lineRefs = React.useRef<Record<string, HTMLDivElement | null>>({});
  const pauseTimer = React.useRef<number | null>(null);
  const lastTouchY = React.useRef<number | null>(null);

  const scrollToActive = React.useCallback(() => {
    const el = activeLineId ? lineRefs.current[activeLineId] : null;
    if (el) followLine(el, true);
  }, [activeLineId]);

  // Not on the first render: a topic opens on its title, not scrolled under the player. From the
  // first line change on, while the video plays and the learner is not scrolling, the
  // transcript follows it (Nelson, 23 Oct 2026): whenever the active line is not wholly in the
  // readable part (below the docked player), it comes in a third of the way down.
  const mountedLineId = React.useRef(activeLineId);
  React.useEffect(() => {
    if (mountedLineId.current === activeLineId) return;
    mountedLineId.current = null;
    if (!following) return;
    const el = activeLineId ? lineRefs.current[activeLineId] : null;
    if (el) followLine(el);
  }, [activeLineId, following]);

  function pauseFollow(direction: "up" | "down") {
    setScrollDirection(direction);
    setFollowing(false);
    if (pauseTimer.current) window.clearTimeout(pauseTimer.current);
    pauseTimer.current = window.setTimeout(() => setFollowing(true), TRANSCRIPT_FOLLOW_PAUSE_MS);
  }

  function handleWheel(e: React.WheelEvent) {
    pauseFollow(e.deltaY > 0 ? "down" : "up");
  }

  function handleTouchMove(e: React.TouchEvent) {
    const y = e.touches[0]?.clientY;
    if (y == null) return;
    if (lastTouchY.current != null) {
      // Touch drag down (finger moves down) scrolls content up, and vice versa.
      pauseFollow(y < lastTouchY.current ? "down" : "up");
    }
    lastTouchY.current = y;
  }

  function resumeFollow() {
    if (pauseTimer.current) window.clearTimeout(pauseTimer.current);
    setFollowing(true);
    scrollToActive();
  }

  function handleTouchStart(e: React.TouchEvent) {
    lastTouchY.current = e.touches[0]?.clientY ?? null;
  }

  // Keys that scroll, pressed in the transcript: the learner is moving it themselves. Not in
  // the language select, and not Space on a control (it presses the control).
  function handleKeyDown(e: React.KeyboardEvent) {
    if (!isScrollKey(e.key)) return;
    const t = e.target as HTMLElement;
    if (t.closest("select, input, textarea")) return;
    if (e.key === " " && t.closest("button, a")) return;
    pauseFollow(e.key === "ArrowUp" || e.key === "PageUp" || e.key === "Home" ? "up" : "down");
  }

  React.useEffect(
    () => () => {
      if (pauseTimer.current) window.clearTimeout(pauseTimer.current);
    },
    [],
  );

  // "Sync to Video" rises in from below (short4) and sinks back down as it leaves (short3,
  // R8/R10), keeping its arrow while it goes; the leaving pill is inert and click-through.
  const pill = useExitTransition(!following, MOTION_MS.short3);
  const pillDirection = useFrozenWhileClosed(scrollDirection, !following);

  // A YouTube video has no transcript in the player (4 Nov 2026). Embedded (row 9), an Info alert
  // says its progress is not tracked, and asks to mark it complete when the learner comes back to
  // the tab; the feedback row stays, with Mark as Complete when the shell gives it.
  if (topic?.youtube) {
    return (
      <div className={styles.youtube}>
        <div className={`sk-scroll ${styles.youtubeBody}`}>
          {topic.youtube.embed ? (
            askToMark ? (
              <InlineAlert
                tone="info"
                title="Welcome back. Did you finish the video?"
                description="Your progress on YouTube isn’t tracked. If you watched it to the end, select Mark as Complete below."
              />
            ) : (
              <InlineAlert
                tone="info"
                title="Your progress on this video isn’t tracked"
                description="When you have watched it, select Mark as Complete. If you watch it on YouTube, come back here to mark it complete."
              />
            )
          ) : (
            <p className={`sk-text-body-medium-regular ${styles.noTranscriptVideo}`}>
              No transcript available for this video.
            </p>
          )}
          {/* The licence ends the tab's content here too, not the pinned row (22 Dec 2026). */}
          <p className={styles.licence}>
            <a href="#" className={`sk-text-body-small-medium ${styles.licenceLink}`}>
              CC BY-SA 4.0
            </a>
          </p>
        </div>
        <ContentFeedback
          className={styles.feedbackYoutube}
          action={endAction ?? undefined}
          value={feedback}
          onLike={() => setFeedback(feedback === "like" ? null : "like")}
          onDislike={() => setFeedback(feedback === "dislike" ? null : "dislike")}
          onReport={() => showToast("Thanks, we'll take a look.")}
        />
      </div>
    );
  }

  if (!topic || !transcript.length) {
    return (
      <p className={`sk-text-body-medium-regular ${styles.noTranscript}`}>
        No transcript available for this topic.
      </p>
    );
  }

  return (
    <div
      className={styles.root}
      onWheel={handleWheel}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onKeyDown={handleKeyDown}
    >
      {/* Controls row below the tabs: Language (left) · Add Note (right).
          Transcript download lives in the Downloads tab as a resource. */}
      <div className={styles.controls}>
        <label className={`sk-text-body-medium-medium ${styles.language}`}>
          Language:
          <span className={styles.selectWrap}>
            <select
              aria-label="Caption language"
              onChange={(e) => track("video_language_change", { language: e.target.value })}
              className={`sk-text-body-medium-medium ${styles.select}`}
            >
              <option value="en">English</option>
              <option value="es">Español</option>
              <option value="fr">Français</option>
            </select>
            <ChevronDown size={14} strokeWidth={1.5} className={styles.selectChevron} />
          </span>
        </label>
        <button
          type="button"
          onClick={() =>
            openNoteEditor({
              lineId: transcript.some((l) => l.id === activeLineId)
                ? (activeLineId ?? undefined)
                : transcript[0]?.id,
            })
          }
          // Shown in both scopes (decision 044, amended 10 Dec 2026): a note is saved at a moment of
          // the video, the line's timestamp, so the Notes tab is never a dead end in the Open edX scope.
          // DS Link Button, Type=Brand · Hierarchy=Primary · md: 1px bottom stroke in border/primary.
          className={`sk-text-body-medium-semibold ${styles.addNote}`}
        >
          <Icon icon={Plus} size={16} className={styles.addNoteIcon} />
          <span className={styles.addNoteLabel}>Add Note</span>
        </button>
      </div>

      <div className={styles.linesFrame}>
        <div data-transcript-lines="" className={cn("sk-scroll", styles.lines, CONTENT_BLEED[bp])}>
          {transcript.map((line) => {
            const note = notes.find((n) => n.transcriptLineId === line.id && n.topicId === topicId);
            const hasNote = Boolean(note);
            return (
              <div
                key={line.id}
                ref={(el) => {
                  lineRefs.current[line.id] = el;
                }}
              >
                <TranscriptLine
                  ts={line.ts}
                  text={line.text}
                  active={line.id === activeLineId}
                  hasNote={hasNote}
                  device={lineDevice}
                  padX={CONTENT_PX[bp]}
                  onSeek={() => {
                    seekVideoTo(tsToSeconds(line.ts), line.id);
                    track("transcript_line_click", { lineId: line.id, newTs: line.ts });
                    resumeFollow();
                  }}
                  onAddNote={() => openNoteEditor({ lineId: line.id })}
                  onEditNote={() => note && openNoteEditor({ noteId: note.id })}
                />
              </div>
            );
          })}
          {/* The content licence ends the list and scrolls with it, so it does not hold a pinned
              row's height away from the lines (Nelson, 22 Dec 2026). Open edX has a licence per
              video, so it shows in both scopes. */}
          <p className={cn(styles.licence, CONTENT_PX[bp])}>
            <a href="#" className={`sk-text-body-small-medium ${styles.licenceLink}`}>
              CC BY-SA 4.0
            </a>
          </p>
        </div>

        {pill.mounted ? (
          <div
            data-state={pill.state}
            onAnimationEnd={pill.onAnimationEnd}
            {...inertProps(pill.state === "closed")}
            className={cn(
              "sk-animate-rise",
              styles.syncPill,
              pill.state === "closed" && styles.syncPillClosed,
            )}
          >
            <Button
              variant="primary"
              size="sm"
              rightIcon={pillDirection === "down" ? ChevronUp : ChevronDown}
              onClick={resumeFollow}
            >
              Sync to Video
            </Button>
          </div>
        ) : null}
      </div>

      {/* Feedback footer (ICP Phase 1). ContentFeedback carries its own DS 12/12 padding, so no
          wrapper padding here. The licence is no longer in it: it ends the transcript list and
          scrolls away with it (Nelson, 22 Dec 2026). With no action, the row holds only invented
          items, so in the Open edX scope it goes and the lines get its height. */}
      <ContentFeedback
        className={styles.feedback}
        action={endAction ?? undefined}
        value={feedback}
        onLike={() => setFeedback(feedback === "like" ? null : "like")}
        onDislike={() => setFeedback(feedback === "dislike" ? null : "dislike")}
        onReport={() => showToast("Thanks, we'll take a look.")}
      />
    </div>
  );
}
