import * as React from "react";
import { ExternalLink, Maximize2, Minimize2 } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import { InlineAlert } from "@/components/atoms/InlineAlert";
import { useBreakpoint } from "@/lib/useBreakpoint";
import { cn } from "@/lib/utils";
import styles from "./ScormContainer.module.css";

/** loading → running in the page; `window` while it runs in its own window; `error` when it fails. */
export type ScormState = "loading" | "running" | "window" | "error";

export interface ScormContainerProps {
  title: string;
  state?: ScormState;
  /** The package itself, as the platform's iframe would show it (state `running`). */
  children?: React.ReactNode;
  /** When the learner last opened the package window ("today at 10:42"), state `window`. */
  openedAt?: string;
  /** The package's duration, for the new-window card ("about 20 min"). */
  durationLabel?: string;
  onRetry?: () => void;
  onSkip?: () => void;
  /** The SCORM XBlock's "Launch unit in new window". */
  onLaunchWindow?: () => void;
  /** Back from the window: the package plays in the page again. */
  onPlayInPage?: () => void;
  /**
   * A course package (Activity group D) brings its own menu and navigation: the frame takes this
   * height in px, the height of the window the player shows, instead of 16:9 (Figma group D;
   * Nelson, 9 Nov 2026).
   */
  frameHeight?: number;
  /**
   * A course package with nothing of ours around it: no controls above, no border, no radius, the
   * frame edge to edge in the content area (Nelson, 11 Nov 2026).
   */
  bare?: boolean;
  /**
   * ADR 023. True in the native app: a small screen shows only the warning, with no way into
   * the package. This prototype has no native shell, so the default stays false and mobile web
   * offers Open anyway. A host that embeds the player in the app sets it true.
   */
  nativeApp?: boolean;
  className?: string;
}

/**
 * ADR 023. The web prototype is not the native app. Mobile web can open a package from the
 * small-screen warning; the native app cannot.
 */
export const SCORM_NATIVE_APP = false;

/**
 * The SCORM package's frame, as the Open edX SCORM XBlock (openedx-scorm-xblock) renders it and as
 * the Figma Activity screens draw it (ICP page 7428:1069, Row A in the page, Row B new window, A7
 * error; Nelson's SKO match review, 28 Oct 2026): the package plays in the page straight away,
 * with no launch card, no tabs and no chips. Above the frame, right-aligned, the two controls the
 * XBlock offers: "Launch unit in new window" and Fullscreen. The package itself renders in an
 * iframe served by the platform, so all we own is the chrome around it, and the error state: today
 * a failed package returns a bare HTTP 500 with no explanation, which reads as a broken course
 * rather than a broken asset.
 */
export function ScormContainer({
  title,
  state = "loading",
  children,
  openedAt,
  durationLabel,
  onRetry,
  onSkip,
  onLaunchWindow,
  onPlayInPage,
  frameHeight,
  bare = false,
  nativeApp = SCORM_NATIVE_APP,
  className,
}: ScormContainerProps) {
  const frameRef = React.useRef<HTMLDivElement>(null);
  const enterRef = React.useRef<HTMLButtonElement>(null);
  const exitRef = React.useRef<HTMLButtonElement>(null);
  const wasFullscreen = React.useRef(false);
  const bp = useBreakpoint();
  const [fullscreen, setFullscreen] = React.useState(false);
  React.useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === frameRef.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  // The enter control sits outside the frame, so it leaves the screen with the fullscreen
  // element. Focus moves to the exit control inside the frame, and back when the learner leaves
  // (the button, or Esc, which the browser still handles).
  React.useEffect(() => {
    if (fullscreen) exitRef.current?.focus();
    else if (wasFullscreen.current) enterRef.current?.focus();
    wasFullscreen.current = fullscreen;
  }, [fullscreen]);
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void frameRef.current?.requestFullscreen?.();
  };
  const inPage = state === "loading" || state === "running";
  // On a phone the warning stands in front of the package until the learner chooses to open it.
  // Desktop is unchanged: the warning is hidden from the md breakpoint up.
  const [openedAnyway, setOpenedAnyway] = React.useState(false);
  const phoneHold = state !== "error" && !bare && (nativeApp || !openedAnyway);

  return (
    <section
      className={cn(styles.scorm, className)}
      data-scorm-surface={nativeApp ? "native" : "web"}
    >
      {state !== "error" && !bare ? (
        <div className={cn(styles.controls, phoneHold && styles.phoneHidden)}>
          {inPage ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                rightIcon={ExternalLink}
                onClick={onLaunchWindow}
              >
                Launch unit in new window
              </Button>
              <Button
                ref={enterRef}
                variant="secondary"
                size="sm"
                leftIcon={Maximize2}
                onClick={toggleFullscreen}
              >
                Fullscreen
              </Button>
            </>
          ) : (
            <Button variant="secondary" size="sm" onClick={onPlayInPage}>
              Play it in this page
            </Button>
          )}
        </div>
      ) : null}

      {/* DS LMS / Activity · SCORM Frame (20328:3488): r12, shadow-card. In the page it is the
          package (16:9, at most 52vh tall, scrolling inside; a course package at window height);
          the loading, window and error states centre their text, the error in its own colours. */}
      <div
        ref={frameRef}
        className={cn(
          styles.frame,
          phoneHold && styles.phoneHidden,
          !bare && styles.framed,
          fullscreen
            ? styles.fullscreen
            : state === "window"
              ? ""
              : frameHeight
                ? styles.clip
                : styles.ratio,
          state === "error" ? styles.error : state === "running" ? styles.running : styles.message,
        )}
        style={
          frameHeight && !fullscreen && state !== "window" ? { height: frameHeight } : undefined
        }
        role="group"
        aria-label={title}
        aria-busy={state === "loading" || undefined}
      >
        {fullscreen ? (
          <div className={styles.exitBar}>
            <Button
              ref={exitRef}
              type="button"
              variant="secondary"
              size={bp === "mobile" ? "md" : "sm"}
              leftIcon={Minimize2}
              aria-label="Exit fullscreen"
              onClick={() => {
                if (document.fullscreenElement) void document.exitFullscreen();
              }}
            >
              Exit fullscreen
            </Button>
          </div>
        ) : null}
        {state === "loading" ? (
          <>
            <span className={`sk-text-body-large-semibold ${styles.muted}`}>Loading activity…</span>
            <span className={`sk-text-body-medium-regular ${styles.muted}`}>
              Interactive packages can take a few seconds to start.
            </span>
          </>
        ) : state === "error" ? (
          <>
            <span className={`sk-text-body-large-semibold ${styles.errorText}`}>
              This activity couldn&rsquo;t load
            </span>
            <span className={`sk-text-body-medium-regular ${styles.errorDetail}`}>
              Our activity server didn&rsquo;t respond. Your progress elsewhere is safe.
            </span>
            <div className={styles.errorActions}>
              <Button variant="primary" size="md" onClick={onRetry}>
                Try again
              </Button>
              <Button variant="secondary" size="md" onClick={onSkip}>
                Skip for now
              </Button>
            </div>
          </>
        ) : state === "window" ? (
          // Row B (B2): the package is open in its own window; this page waits for its result.
          <>
            <span className={`sk-text-body-large-semibold ${styles.title}`}>{title}</span>
            <span className={`sk-text-body-medium-regular ${styles.muted}`}>
              Opens in a new window{durationLabel ? ` · about ${durationLabel}` : ""}
            </span>
            <div className={styles.windowAction}>
              <Button
                variant="secondary"
                size="md"
                rightIcon={ExternalLink}
                onClick={onLaunchWindow}
              >
                Open the activity window
              </Button>
            </div>
            {openedAt ? (
              <span className={`sk-text-body-small-regular ${styles.muted}`}>
                Opened in a new window {openedAt}
              </span>
            ) : null}
          </>
        ) : (
          children
        )}
      </div>

      {state === "window" ? (
        <InlineAlert
          tone="info"
          title="The activity is open in another window"
          description="When you finish there, your result appears on this page."
        />
      ) : null}

      {/* Only where it is true: on a small screen (it read as noise on desktop). Mobile web can
          continue into the package. The native app (ADR 023) stops at the warning. */}
      {phoneHold ? (
        <div className={styles.phoneOnly}>
          <InlineAlert
            tone="info"
            title="Best viewed on a larger screen"
            description="Interactive activities work best on a larger screen and may not be fully supported in the mobile app. Open this one on desktop or the web."
            action={
              nativeApp ? undefined : (
                <Button variant="primary" size="md" onClick={() => setOpenedAnyway(true)}>
                  Open anyway
                </Button>
              )
            }
          />
        </div>
      ) : null}
    </section>
  );
}
