import * as React from "react";
import {
  AlertCircle,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Icon } from "@/lib/icons";
import { cn, secondsToTs } from "@/lib/utils";
import { CAPTION_MAX_LINES, CAPTION_SMALL_PLAYER, captionAt, captionBudget } from "@/lib/captions";
import styles from "./VideoPlayer.module.css";
import { MOTION_MS } from "@/lib/motion/tokens";
import { useExitTransition, useFrozenWhileClosed } from "@/lib/useExitTransition";
import { usePlaybackClock } from "@/lib/playback/usePlaybackClock";
import type { TranscriptLine, VideoState } from "@/lib/types";

/** DS `_Video actions bar` Size. Set by the caller; the bar never re-sizes itself. */
export type VideoPlayerSize = "sm" | "md" | "lg";

/** Why playback stopped. */
export type PauseReason = "pause" | "end" | "hidden" | "unmount";

export interface VideoPlayerProps {
  /**
   * A real video for the picture (lib/playback/sampleVideo). It follows the player's clock, which
   * still runs the time, the slider and the completion: play, pause, speed, volume and every seek
   * are passed on, and it loops when the topic is longer than the file. Left out, or when it
   * fails to load: the poster or the flat brand colour.
   */
  src?: string;
  /**
   * The poster: a photo shown in the frame until playback first starts, as a `<video poster>`
   * (Figma Video Cards 1–3 and 7; Nelson's SKO match review, 28 Oct 2026). Left out: the flat
   * brand colour.
   */
  poster?: string;
  /**
   * Artwork that stays in the frame for the whole playback, over the flat brand colour: the DS
   * `Podcast-Player` (20328:3337) is this player with the episode artwork in place of a picture.
   */
  artwork?: React.ReactNode;
  /** Total duration in seconds (for the placeholder scrubber). */
  durationSeconds?: number;
  /**
   * Controlled current time: the player jumps to it whenever it (or `seekKey`) changes. While
   * playing, the player keeps the running time itself, so a controlled player never freezes
   * and its caller is not re-rendered on every tick.
   */
  currentTime?: number;
  /**
   * Changes when the caller sets `currentTime` from outside (a transcript line, the demo menu),
   * so a jump to the value it already had still applies.
   */
  seekKey?: number;
  /** A jump by the learner (slider, skip buttons). */
  onSeek?: (seconds: number) => void;
  /**
   * Time PLAYED, not seeked: called on every tick of the simulated clock while playing, with the
   * stretch played, so a caller can count coverage (BR-01). Optional: the player's own time
   * moves either way.
   */
  onPlaybackAdvance?: (from: number, to: number) => void;
  /** Playback started, at `seconds`. */
  onPlay?: (seconds: number) => void;
  /** Playback stopped at `seconds`: Pause, the end, the tab hidden, or the player gone. */
  onPause?: (seconds: number, reason: PauseReason) => void;
  /** Play at the end: playback starts again from 00:00 (not a seek). */
  onRestart?: () => void;
  /**
   * Caption cues: the transcript lines of the topic. The overlay prints the line for the
   * current time (the first line before it starts). None, or left out: no caption overlay.
   */
  captions?: Pick<TranscriptLine, "ts" | "text">[];
  /** Lifecycle state for edge-case rendering: ready · loading · error · unavailable · ended. */
  state?: VideoState;
  onRetry?: () => void;
  onReplay?: () => void;
  /** Explicit height (sticky docking): pixels, or a CSS length such as "50dvh". Animates between
   *  the full and docked heights. */
  heightPx?: number | string;
  /** Docked (scrolled) treatment: drop shadow + bottom-only corners. */
  docked?: boolean;
  /**
   * DS `_Video actions bar` Size (9264:576129), one row in the DS order:
   * - lg: padding 3xl/16/16/16, gap 4. Play · Skip back · Skip forward · Volume slider ·
   *   progress (padding 8) · Speed · CC · Maximize.
   * - md: padding 3xl/12/8/12, gap 2. The volume is a button (mute) without the slider and
   *   the progress padding is 4.
   * - sm: padding 8/4/4/4, gap 2. Play · Volume on the left, Skip back · Skip forward ·
   *   Maximize on the right.
   * Two things the DS md and sm variants do not draw are kept: Speed and CC (before
   * Maximize, as on lg), and on sm the progress slider, on a row of its own above the
   * buttons, so a phone can still scrub.
   * Default `auto`: CSS container queries on the player pick md from 480px and lg from
   * 640px of player width (the DS frames are 240 to 343 sm, 560 to 600 md, 720 and up lg),
   * so the right bar is there on first paint and never swaps after mount. `md` never grows
   * to lg, and falls back to sm below 480px, where its row does not fit.
   */
  size?: VideoPlayerSize | "auto";
  className?: string;
}

const SPEEDS = [0.5, 1, 1.25, 1.5, 2];
const SKIP_SECONDS = 10;
/** DS timestamps are two-digit minutes ("00:00", "08:24"). */
const clock = (seconds: number) => secondsToTs(seconds).padStart(5, "0");
/** Translucent surfaces are tokens that carry their own alpha (bg/overlay-soft, bg/on-media-soft, bg/overlay): no color-mix, no layer opacity. */

/**
 * DS `_Video action button`: 32×32, padding 8, radius 6 (Radius/fixed-sm). Layout only.
 * With larger touch targets on (the mobile default) the button stays 32×32, as the note on
 * the mobile frames asks: a pseudo-element extends the hit area to 44 high (8 above, 4
 * below, which is the sm bar's own padding) and by 1px on each side, half the 2px gap, so
 * two neighbours never overlap.
 */
const ACTION_LAYOUT = styles.action;
/**
 * The DS bar uses the Solid icons (play, pause, skip-back, skip-forward, volume-max): the
 * closed shape of the lucide glyph is filled, the open strokes (volume waves) stay lines.
 */
const SOLID = styles.solid;
/** Colour, Type = icon (Play, Skip, Maximize): 16px icon in icon/on-media. Volume uses VOLUME_TONE. */
const ACTION_ICON = styles.actionIcon;
/** Colour, Type = Playback speed / Subtitles/CC: body-small/Semibold text/on-media. */
const ACTION_LABEL = styles.actionText;
/** State=Hover (only while the button is not active): bg/on-media-soft + backdrop-blur-sm. */
const ACTION_HOVER = styles.actionHover;
/**
 * DS `_Video volume slider` (9264:575621 rest / 9264:575737 hover), lg only: on hover the
 * whole group takes bg/on-media-soft and the inner volume button keeps bg/overlay-soft, so
 * the button has no hover colour of its own. At rest the button is bg/overlay-soft like
 * every other action: that is what the ready-for-dev screens show (the DS component draws
 * it bg/on-media-soft at rest; the screens override it).
 */
const VOLUME_TONE_GROUP = styles.actionIcon;
/** The same button under a container query: its own hover below lg, the group's from lg (added to sm's tone). */
const VOLUME_TONE_LG_UP = styles.volumeToneLgUp;
/**
 * DS `Progress slider`: no handle, the 8px bg/on-media line is its own end (an 8px square
 * at 00:00). The thumb is that end: 8px, bg/on-media. Track, line and end are straight
 * (DS, 13 Oct 2026: the video sliders end straight like every progress bar).
 */
const SEEK_THUMB = styles.seek;
/** DS volume slider handle: 12px round bg/on-media thumb (WebKit + Firefox). The 4px track under it is straight. */
const VOLUME_THUMB = styles.volumeSlider;

const TOOLTIP_ALIGN = {
  start: styles.alignStart,
  center: styles.alignCenter,
  end: styles.alignEnd,
} as const;

interface ActionButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "type"> {
  /** Accessible name; also the tooltip text unless `tooltip` is set. */
  label: string;
  tooltip?: string;
  /** Icon (16px, icon/on-media) or text label (Speed / CC). */
  kind?: "icon" | "label";
  /** On-state (CC while captions are on): bg/on-media + text/on-fixed, no hover. */
  active?: boolean;
  /** Rest + hover colours that replace the kind's defaults (the volume button). */
  tone?: string;
  /** Tooltip alignment, so the first and last buttons stay inside the player. */
  align?: keyof typeof TOOLTIP_ALIGN;
  /** Classes for the wrapper, which is the flex item of the bar (its `order` on sm). */
  wrapClassName?: string;
  /** Marks the button as ours, not Open edX's (data-invented on the wrapper, lib/edx-scope). */
  invented?: string;
}

/**
 * DS `_Video action button` + `_Video action tooltip` (Badge=False).
 * The Badge=True variant (keyboard shortcut chip) is not rendered because the player
 * has no keyboard shortcuts yet.
 */
function ActionButton({
  label,
  tooltip = label,
  kind = "icon",
  active = false,
  tone,
  align = "center",
  wrapClassName,
  invented,
  className,
  children,
  ...rest
}: ActionButtonProps) {
  return (
    <span data-invented={invented} className={cn(styles.actionWrap, wrapClassName)}>
      <button
        type="button"
        aria-label={label}
        className={cn(
          ACTION_LAYOUT,
          // Speed and CC are 32 wide in the DS: 4 of side padding lets "CC" and "1×" fit in
          // the 32 minimum, and a longer speed ("1.25×") still grows the button.
          kind === "label" && cn("sk-text-body-small-semibold", styles.actionLabelKind),
          active
            ? styles.actionActive
            : tone ?? cn(kind === "label" ? ACTION_LABEL : ACTION_ICON, ACTION_HOVER),
          className,
        )}
        {...rest}
      >
        {children}
      </button>
      <span
        aria-hidden
        className={cn(
          // Shown while its button (the previous sibling) is hovered or focused; Elevation/level4.
          "sk-text-body-medium-semibold",
          styles.tooltip,
          TOOLTIP_ALIGN[align],
        )}
      >
        {tooltip}
      </span>
    </span>
  );
}

/**
 * Lightweight video player. A flat brand-colour placeholder, or a real file (`src`) that follows its clock.
 * Mirrors DS `Video player 16:9` + `_Video actions bar` (9264:576771 / 9264:576129):
 * one row of action buttons around the progress slider, all bound to tokens.
 * Paused: `_Video overlay action` scrim + centred play button. Playing: bar only.
 * Edge states (loading / error / unavailable / ended) render a centered overlay.
 */
export function VideoPlayer({
  src,
  poster,
  artwork,
  durationSeconds = 200,
  currentTime: controlledTime = 0,
  seekKey,
  onSeek,
  onPlaybackAdvance,
  onPlay,
  onPause,
  onRestart,
  captions: cues,
  state: stateProp = "ready",
  onRetry,
  onReplay,
  heightPx,
  docked = false,
  size = "auto",
  className,
}: VideoPlayerProps) {
  const [playing, setPlaying] = React.useState(false);
  const state: VideoState = stateProp;
  const [speedIdx, setSpeedIdx] = React.useState(1);
  // CC starts off (Figma Video Cards 1–3 and 7; Nelson's SKO match review, 28 Oct 2026): a caption
  // on by default covered the paused frame at 0:00, and the play button once docked.
  const [captions, setCaptions] = React.useState(false);
  // Until the first Play the poster stands in for the frame, as a real video's poster.
  const [started, setStarted] = React.useState(false);
  const [volume, setVolume] = React.useState(75);
  const [muted, setMuted] = React.useState(false);
  const [fullscreen, setFullscreen] = React.useState(false);
  // The player always keeps its own position: the slider and the skip buttons (which the DS bar
  // shows at every size) work wherever it is dropped in, and playback moves it without a round
  // trip through the caller. A new `currentTime` (or `seekKey`) from the caller moves it there.
  const [currentTime, setOwnTime] = React.useState(controlledTime);
  React.useEffect(() => {
    setOwnTime(controlledTime);
    if (controlledTime > 0) setStarted(true);
  }, [controlledTime, seekKey]);
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const videoRef = React.useRef<HTMLVideoElement>(null);
  // A file that fails to load (no signature, offline) leaves the poster in place.
  const [videoFailed, setVideoFailed] = React.useState(false);
  const showVideo = Boolean(src) && !videoFailed && state !== "unavailable";

  // Classes per size of the action bar, which has three. `auto` is sm, then what md adds from
  // 30rem (`mdUp`) and lg from 40rem (`lgUp`) of player width. `md` is sm + mdUp, without the lg
  // classes: the md row needs 480px, so a forced md player falls back to sm on a phone.
  const pick = (sm: string, lg: string, mdUp = "", lgUp = "") =>
    size === "lg" ? lg : size === "sm" ? sm : size === "md" ? cn(sm, mdUp) : cn(sm, mdUp, lgUp);
  const pct = durationSeconds > 0 ? Math.min(100, (currentTime / durationSeconds) * 100) : 0;
  const audible = muted ? 0 : volume;
  // On a phone-size player (under 480px wide) a caption shows at most two lines (Nelson, 15 Dec
  // 2026), so it never covers the video. The block size starts unlimited; when a block wraps to
  // more lines, useCaptionBudget lowers it and the cue shows in smaller blocks, one after the
  // other. Wider players show each cue whole, as before.
  const [captionBudget, setCaptionBudget] = React.useState(Infinity);
  const caption = cues
    ? captionAt(cues, currentTime, {
        maxChars: captionBudget,
        endSeconds: durationSeconds,
      })
    : null;
  // The caption overlay fades in when CC turns on (short3) and out when it turns off (short2),
  // keeping its last line while it goes. The line itself is content: a new line swaps in place.
  const captionShown = Boolean(captions && caption && state === "ready");
  const captionPresence = useExitTransition(captionShown, MOTION_MS.short2);
  const shownCaption = useFrozenWhileClosed(caption, captionShown);
  const captionBoxRef = React.useRef<HTMLDivElement>(null);
  const captionLineRef = React.useRef<HTMLSpanElement>(null);
  useCaptionBudget(captionLineRef, wrapRef, shownCaption, captionPresence.mounted, setCaptionBudget);
  useCaptionFit(captionBoxRef, captionLineRef, wrapRef, shownCaption, captionPresence.mounted);

  React.useEffect(() => {
    function onChange() {
      setFullscreen(document.fullscreenElement === wrapRef.current);
    }
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // The simulated clock (no media file): advances while playing, at the selected speed.
  function stop(seconds: number, reason: PauseReason) {
    setPlaying(false);
    onPause?.(seconds, reason);
  }
  usePlaybackClock({
    playing: playing && state === "ready",
    time: currentTime,
    duration: durationSeconds,
    speed: SPEEDS[speedIdx],
    onAdvance: (from, to) => {
      setOwnTime(to);
      onPlaybackAdvance?.(from, to);
    },
    onEnd: () => stop(durationSeconds, "end"),
    onHidden: () => stop(currentTime, "hidden"),
  });
  // The real video follows the clock: same play state, speed and sound, and the same position
  // (within the file, which loops) whenever the two drift apart by more than a second, which is
  // what a seek does.
  const playingNow = playing && state === "ready";
  React.useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (playingNow) video.play().catch(() => {});
    else video.pause();
  }, [playingNow, showVideo]);
  React.useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = SPEEDS[speedIdx];
  }, [speedIdx, showVideo]);
  React.useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = volume / 100;
    video.muted = muted;
  }, [volume, muted, showVideo]);
  React.useEffect(() => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration) || video.duration <= 0) return;
    const target = currentTime % video.duration;
    if (Math.abs(video.currentTime - target) > 1) video.currentTime = target;
  }, [currentTime, showVideo]);

  // Leaving while playing (another topic, another page) stops playback where it was.
  const stopOnUnmount = React.useRef<() => void>(() => {});
  stopOnUnmount.current = () => {
    if (playing) onPause?.(currentTime, "unmount");
  };
  React.useEffect(() => () => stopOnUnmount.current(), []);

  function togglePlay() {
    if (playing) {
      stop(currentTime, "pause");
      return;
    }
    // Play at the end starts again from the top: a restart, not a seek.
    const restart = currentTime >= durationSeconds;
    if (restart) {
      setOwnTime(0);
      onRestart?.();
    }
    setPlaying(true);
    setStarted(true);
    onPlay?.(restart ? 0 : currentTime);
  }

  function seekTo(seconds: number) {
    setStarted(true);
    setOwnTime(seconds);
    onSeek?.(seconds);
  }

  function handleScrub(e: React.ChangeEvent<HTMLInputElement>) {
    seekTo(Number(e.target.value));
  }

  function skip(delta: number) {
    seekTo(Math.min(durationSeconds, Math.max(0, currentTime + delta)));
  }

  function toggleMute() {
    if (audible === 0 && volume === 0) setVolume(75);
    setMuted(audible !== 0);
  }

  function handleVolume(e: React.ChangeEvent<HTMLInputElement>) {
    const v = Number(e.target.value);
    setVolume(v);
    setMuted(v === 0);
  }

  function toggleFullscreen() {
    const el = wrapRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else el.requestFullscreen?.();
  }

  const volumeIcon = audible === 0 ? VolumeX : audible < 50 ? Volume1 : Volume2;

  return (
    <div
      ref={wrapRef}
      className={cn(
        // The ground is bg/subtle, as the player on the Video screens: the picture is fitted
        // inside it, so a player wider than 16:9 shows the ground on both sides.
        styles.player,
        (size === "auto" || size === "md") && styles.sizeQueries,
        // An explicit height drives the sticky full→docked shrink; otherwise
        // fall back to a capped 16:9 band (Storybook / non-sticky usage).
        heightPx ? "" : styles.band,
        // Docked treatment: square top, rounded bottom (it's flush to the top).
        // Radius as on the screens: 8 on a phone, 6 from tablet up (the DS component alone draws 12).
        docked ? styles.docked : styles.undocked,
        className,
      )}
      style={{
        height: heightPx,
        boxShadow: docked
          ? "0 4px 16px color-mix(in srgb, var(--color-text-default) 18%, transparent)"
          : undefined,
      }}
    >
      {/* The picture: a 16:9 frame fitted in the player's height and centred (Figma: image fill,
          Fit). No real asset is required: a flat brand colour stands in for the video frame (no
          gradients: they are not part of the SkillUp brand, Nelson 21 Oct 2026). */}
      <div className={styles.picture} aria-hidden>
        {showVideo ? (
          <video
            ref={videoRef}
            src={src}
            preload="metadata"
            playsInline
            loop
            className={styles.video}
            onError={() => setVideoFailed(true)}
            onLoadedMetadata={(e) => {
              const video = e.currentTarget;
              video.currentTime = currentTime % video.duration;
              video.playbackRate = SPEEDS[speedIdx];
              video.volume = volume / 100;
              video.muted = muted;
              if (playingNow) video.play().catch(() => {});
            }}
          />
        ) : null}
        {poster && !started && state !== "unavailable" ? (
          <img src={poster} alt="" className={styles.poster} />
        ) : null}
        {artwork ? <div className={styles.artwork}>{artwork}</div> : null}
      </div>

      {state === "ready" ? (
        // Full-size click layer toggles play/pause in both states. Only while paused does it
        // carry the DS `_Video overlay action`: a scrim (bg/overlay on the screens, where the
        // component alone draws bg/overlay-soft) and the centred 64px button: bg/overlay-soft,
        // background blur 16, a 1px light edge and the Solid play icon.
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? "Pause" : "Play"}
          className={styles.clickLayer}
        >
          {!playing ? (
            <>
              {/* No scrim over artwork: the DS Podcast-Player keeps it bright while paused. */}
              {artwork ? null : <span className={styles.scrim} aria-hidden />}
              <span className={styles.bigPlay}>
                <Icon icon={Play} size={20} className={SOLID} />
              </span>
            </>
          ) : null}
        </button>
      ) : (
        <div
          role="status"
          aria-live="polite"
          className={styles.status}
        >
          {state === "loading" ? (
            <>
              <Loader2 size={36} strokeWidth={2} className={`sk-spin ${styles.iconOnMedia}`} />
              <span className={`sk-text-body-medium-medium ${styles.textOnMedia}`}>Loading video…</span>
            </>
          ) : null}
          {state === "error" ? (
            <>
              <Icon icon={AlertCircle} size={36} className={styles.iconOnMedia} />
              <span className={`sk-text-body-medium-medium ${styles.textOnMedia}`}>
                Couldn’t load this video.
              </span>
              <button
                type="button"
                onClick={onRetry}
                className={`sk-text-body-medium-semibold ${styles.fixedButton}`}
              >
                Retry
              </button>
            </>
          ) : null}
          {state === "unavailable" ? (
            // Nothing to retry: the platform cannot bring the video back.
            <div className={styles.unavailable}>
              <Icon icon={AlertCircle} size={36} className={styles.iconOnMedia} />
              <span className={`sk-text-body-large-semibold ${styles.textOnMedia}`}>This video isn’t available</span>
              <span className={`sk-text-body-medium-regular ${styles.textOnMedia}`}>
                It may have been removed, made private or blocked in your region. You can go on to the next topic.
              </span>
            </div>
          ) : null}
          {state === "ended" ? (
            <>
              <span className={`sk-text-body-large-semibold ${styles.textOnMedia}`}>You’ve finished this video</span>
              <button
                type="button"
                onClick={onReplay}
                className={`sk-text-body-medium-semibold ${styles.fixedButton} ${styles.replay}`}
              >
                <Icon icon={RotateCcw} size={16} className={styles.iconOnFixed} /> Replay
              </button>
            </>
          ) : null}
        </div>
      )}

      {captionPresence.mounted ? (
        <div
          ref={captionBoxRef}
          data-state={captionPresence.state}
          onAnimationEnd={captionPresence.onAnimationEnd}
          aria-hidden={captionPresence.state === "closed" || undefined}
          className={cn(
            "sk-animate-fade-short3",
            // Centred with auto margins, not left-1/2: that halves the width the text can
            // use and wraps the caption into a column that a short player clips.
            // pointer-events-none: on sm the caption sits over the seek slider's taller touch area.
            styles.caption,
            // Sits just above the action bar: 70 tall on sm, at most 72 on md and lg since the bar
            // follows the DS. At the old 112 a wrapped caption left the top of a short phone player.
            pick(styles.captionSm, styles.captionLg, styles.captionMdUp),
          )}
        >
          {/* One bg/overlay layer, on the box. At 70% (12 Oct 2026) it keeps white text at
              6.56:1 over a white frame. */}
          <span className={`sk-text-body-medium-medium ${styles.captionText}`}>
            <span ref={captionLineRef} className={styles.captionLine}>
              {shownCaption}
            </span>
          </span>
        </div>
      ) : null}

      {/* DS `_Video actions bar` (9264:576129), one row. Padding: lg 3xl/16/16/16, md
          3xl/12/8/12, sm 8/4/4/4. Spacing/3xl is mode-aware (24 desktop, 20 tablet, 16
          mobile), so the top padding follows the viewport through --vab-top. */}
      {/* An unavailable video has nothing to play: no bar, only its panel. */}
      <div
        hidden={state === "unavailable"}
        className={cn(
          styles.bar,
          pick(styles.barSm, styles.barLg, styles.barMdUp, styles.barLgUp),
        )}
        style={{
          background: "linear-gradient(to top, var(--color-bg-overlay), transparent)",
        }}
      >
        {/* Content: gap 4 on lg, 2 on md and sm. On sm the row wraps once: the progress
            takes the first line (8 above the buttons, which is the height their touch area
            reaches), and `order` puts Volume next to Play and the rest on the right. */}
        <div
          className={cn(
            styles.row,
            pick(styles.rowSm, styles.rowLg, styles.rowMdUp, styles.rowLgUp),
          )}
        >
          <ActionButton label={playing ? "Pause" : "Play"} onClick={togglePlay} align="start">
            <Icon icon={playing ? Pause : Play} size={16} className={SOLID} />
          </ActionButton>
          <ActionButton
            label={`Skip back ${SKIP_SECONDS} seconds`}
            tooltip="Skip back"
            onClick={() => skip(-SKIP_SECONDS)}
            invented="skip: the stock Open edX player has no skip buttons"
            wrapClassName={pick(styles.order2, "", styles.orderMdUp)}
          >
            <Icon icon={SkipBack} size={16} className={SOLID} />
          </ActionButton>
          <ActionButton
            label={`Skip forward ${SKIP_SECONDS} seconds`}
            tooltip="Skip forward"
            onClick={() => skip(SKIP_SECONDS)}
            invented="skip: the stock Open edX player has no skip buttons"
            wrapClassName={pick(styles.order2, "", styles.orderMdUp)}
          >
            <Icon icon={SkipForward} size={16} className={SOLID} />
          </ActionButton>
          {/* lg: DS `_Video volume slider`, volume button + 40×4 slider, gap 4, right pad 8.
              md and sm: the volume button alone (it mutes). */}
          <div
            className={cn(
              styles.volume,
              pick("", styles.volumeLg, "", styles.volumeLgUp),
            )}
          >
            {/* Toggle button: constant name, state carried by aria-pressed. */}
            <ActionButton
              label="Mute"
              aria-pressed={audible === 0}
              tone={pick(cn(ACTION_ICON, ACTION_HOVER), VOLUME_TONE_GROUP, "", VOLUME_TONE_LG_UP)}
              onClick={toggleMute}
            >
              <Icon icon={volumeIcon} size={16} className={SOLID} />
            </ActionButton>
            <input
              type="range"
              min={0}
              max={100}
              value={audible}
              onChange={handleVolume}
              aria-label="Volume"
              // 4px track inside a 24px hit area, as on Seek.
              className={cn(
                styles.range,
                VOLUME_THUMB,
                pick(styles.hide, "", "", styles.showLgUp),
              )}
              style={{
                backgroundImage: `linear-gradient(to right, var(--color-bg-on-media) ${audible}%, var(--color-bg-on-media-soft) ${audible}%)`,
              }}
            />
          </div>

          {/* DS `Video progress`: timestamp start · slider · timestamp end, gap 8, padding 8
              on lg and 4 on md. Decision 019: elapsed / total (the DS draws the time left,
              "-08:24"). tabular-nums keeps the slider from jittering as digits change. */}
          <div
            className={cn(
              styles.progress,
              pick(styles.progressSm, styles.progressLg, styles.progressMdUp, styles.progressLgUp),
            )}
          >
            <span className={`sk-text-body-small-semibold ${styles.time}`}>
              {clock(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={durationSeconds}
              value={currentTime}
              onChange={handleScrub}
              aria-label="Seek"
              aria-valuetext={`${secondsToTs(currentTime)} of ${secondsToTs(durationSeconds)}`}
              // 8px track inside a 24px hit area (WCAG 2.5.8): the padding is part of the
              // target, the gradient is clipped to the content box. The negative margins
              // take the padding back out of the layout, so the bar keeps the DS height.
              // md and lg: 24 high, or 44 with larger touch targets on (the mobile
              // default), centred on the row. sm: always 44, and all of it above the
              // track's own line, so it never reaches the buttons under it.
              className={cn(
                // bg-transparent: a range input is white by default, which hid the unplayed part
                // of the track (bg/on-media-soft is translucent).
                styles.range,
                SEEK_THUMB,
                pick(styles.seekSm, styles.seekLg, styles.seekMdUp),
              )}
              style={{
                backgroundImage: `linear-gradient(to right, var(--color-bg-on-media) ${pct}%, var(--color-bg-on-media-soft) ${pct}%)`,
              }}
            />
            <span className={`sk-text-body-small-semibold ${styles.time}`}>
              {/* DS `Timestamp end`: the time left, with a minus ("-08:24"). */}
              {`-${clock(Math.max(0, durationSeconds - currentTime))}`}
            </span>
          </div>

          {/* sm: the DS `Actions` frame grows, which sends the next buttons to the right. */}
          <span
            aria-hidden
            className={pick(styles.spacerSm, styles.hide, styles.spacerMdUp)}
          />
          <ActionButton
            kind="label"
            // Name contains the visible speed (WCAG 2.5.3 label in name).
            label={`Playback speed, ${SPEEDS[speedIdx]}×`}
            tooltip="Playback speed"
            onClick={() => setSpeedIdx((i) => (i + 1) % SPEEDS.length)}
            wrapClassName={pick(styles.order3, "", styles.orderMdUp)}
          >
            {/* DS Type=Playback speed: the number, then the 8px `playback-x` icon (1.5 stroke). */}
            {SPEEDS[speedIdx]}
            <Icon icon={X} size={8} strokeWidth={1.5} absoluteStrokeWidth aria-hidden />
          </ActionButton>
          <ActionButton
            kind="label"
            label="CC, subtitles"
            tooltip="Subtitles/CC"
            active={captions}
            aria-pressed={captions}
            onClick={() => setCaptions((c) => !c)}
            wrapClassName={pick(styles.order3, "", styles.orderMdUp)}
          >
            CC
          </ActionButton>
          <ActionButton
            label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
            onClick={toggleFullscreen}
            align="end"
            wrapClassName={pick(styles.order3, "", styles.orderMdUp)}
          >
            <Icon icon={fullscreen ? Minimize2 : Maximize2} size={16} />
          </ActionButton>
        </div>
      </div>
    </div>
  );
}

/**
 * The caption box hugs its longest line (Nelson, 12 Dec 2026). A wrapped block keeps the width of
 * the space it wrapped in, so: let the box take its natural width (up to the CSS max), measure
 * each wrapped line, then set the box to the longest line plus the text padding. The lines keep
 * the same breaks, since each fits that width. Runs again when the text or the player size
 * changes.
 */
function useCaptionFit(
  boxRef: React.RefObject<HTMLDivElement | null>,
  lineRef: React.RefObject<HTMLSpanElement | null>,
  playerRef: React.RefObject<HTMLDivElement | null>,
  text: string | null | undefined,
  mounted: boolean,
) {
  React.useLayoutEffect(() => {
    const box = boxRef.current;
    const line = lineRef.current;
    if (!mounted || !box || !line) return;
    const fit = () => {
      box.style.width = "";
      const rects = Array.from(line.getClientRects());
      if (rects.length < 2) return; // one line: fit-content already hugs it
      const longest = Math.max(...rects.map((r) => r.width));
      const pad = box.offsetWidth - box.clientWidth + (box.firstElementChild ? horizontalPadding(box.firstElementChild) : 0);
      box.style.width = `${Math.ceil(longest + pad) + 1}px`; // +1: no re-wrap from subpixel rounding
    };
    fit();
    const player = playerRef.current;
    if (!player || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(fit);
    ro.observe(player);
    return () => ro.disconnect();
  }, [boxRef, lineRef, playerRef, text, mounted]);
}

/**
 * Keeps the caption to CAPTION_MAX_LINES lines on a phone-size player (Nelson, 15 Dec 2026).
 * After each caption renders, counts its wrapped lines; if there are more, sets the block size
 * that two lines hold (captionBudget) before the browser paints, so a too-long block is never
 * seen. A wider player starts again unlimited.
 */
function useCaptionBudget(
  lineRef: React.RefObject<HTMLSpanElement | null>,
  playerRef: React.RefObject<HTMLDivElement | null>,
  text: string | null | undefined,
  mounted: boolean,
  setBudget: React.Dispatch<React.SetStateAction<number>>,
) {
  React.useLayoutEffect(() => {
    const line = lineRef.current;
    const player = playerRef.current;
    if (!mounted || !line || !text || !player || player.clientWidth >= CAPTION_SMALL_PLAYER) return;
    const rects = Array.from(line.getClientRects());
    const lines = new Set(rects.map((r) => Math.round(r.top))).size;
    if (lines <= CAPTION_MAX_LINES) return;
    // The width a line can use (the box at its widest, less its padding) over the average width
    // of a character of this caption: how many characters two lines hold.
    const pad = line.parentElement ? horizontalPadding(line.parentElement) : 0;
    const lineWidth = player.clientWidth - 32 - pad;
    const charWidth = rects.reduce((sum, r) => sum + r.width, 0) / text.length;
    const fit = captionBudget(lineWidth, charWidth);
    setBudget((b) => (fit < b ? fit : Math.max(12, Math.floor(b * 0.9))));
  }, [lineRef, playerRef, text, mounted, setBudget]);
  React.useEffect(() => {
    const player = playerRef.current;
    if (!player || typeof ResizeObserver === "undefined") return;
    let width = player.clientWidth;
    const ro = new ResizeObserver(([entry]) => {
      const next = Math.round(entry.contentRect.width);
      if (next > width || next >= CAPTION_SMALL_PLAYER) setBudget(Infinity);
      width = next;
    });
    ro.observe(player);
    return () => ro.disconnect();
  }, [playerRef, setBudget]);
}

function horizontalPadding(el: Element) {
  const cs = getComputedStyle(el);
  return parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
}
