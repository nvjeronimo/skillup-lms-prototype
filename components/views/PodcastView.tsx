import * as React from "react";
import { Mic } from "lucide-react";
import { Icon } from "@/lib/icons";
import { ResumeBanner } from "@/components/molecules/ResumeBanner";
import { VideoPlayer } from "@/components/organisms/VideoPlayer";
import { getPodcast } from "@/lib/content";
import { getTopic } from "@/lib/data";
import { useLmsStore } from "@/lib/store";
import { cn, secondsToTs } from "@/lib/utils";
import { usePlaybackRecorder } from "@/lib/playback/usePlaybackRecorder";
import { track } from "@/lib/analytics";
import styles from "./PodcastView.module.css";

/**
 * Podcast, as the ICP template "Podcast — full (canonical)" (4947:3085): a lead line, the DS
 * `Podcast-Player` (20328:3337) at the full content width, its caption line, "In this episode"
 * (the chapters) and the show notes. The player IS the Video player with the episode artwork in
 * the frame, so the controls, speed, captions and the completion rule match Video: measured
 * playback completes the topic at 90% played (BR-01 "Audio reaches ≥ 90%", P1-46). The type is
 * shown once, by the Topic Header badge (decision 045): no badge row in the body.
 */
export function PodcastView({ topicId }: { topicId: string }) {
  const topic = getTopic(topicId);
  const podcast = React.useMemo(() => (topic ? getPodcast(topic) : null), [topicId]); // eslint-disable-line react-hooks/exhaustive-deps
  const resumePositions = useLmsStore((s) => s.resumePositions);
  const saveResumePosition = useLmsStore((s) => s.saveResumePosition);
  const clearResumePosition = useLmsStore((s) => s.clearResumePosition);
  // The demo menu ("Mark 85% watched") moves the playhead through the store's timestamp; the
  // podcast keeps its own time otherwise, so only a jump after mount is followed.
  const storePlayhead = useLmsStore((s) => s.currentVideoTimestamp);
  const seekSeq = useLmsStore((s) => s.seekSeq);
  const mountedSeq = React.useRef<number | null>(seekSeq);

  // `t` follows playback (chapter highlight); `jump` is the controlled time the player moves to
  // on a chapter, the resume banner or the demo menu, and `jumpKey` makes the same jump apply twice.
  const [t, setT] = React.useState(0);
  const [jump, setJump] = React.useState(0);
  const [jumpKey, setJumpKey] = React.useState(0);
  const [resumeHandled, setResumeHandled] = React.useState(false);
  const storedResume = resumePositions[topicId];
  const showResume = !resumeHandled && typeof storedResume === "number" && storedResume > 0;
  const durationSeconds = podcast?.durationSeconds ?? 0;
  const playback = usePlaybackRecorder(topicId, durationSeconds);
  const playEvent = { topicId, topicType: "podcast" };

  function jumpTo(seconds: number) {
    const clamped = Math.max(0, Math.min(durationSeconds, seconds));
    setT(clamped);
    setJump(clamped);
    setJumpKey((k) => k + 1);
  }

  React.useEffect(() => {
    if (mountedSeq.current === seekSeq) return;
    mountedSeq.current = null;
    jumpTo(storePlayhead);
  }, [seekSeq, storePlayhead]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!topic || !podcast) return null;

  return (
    <div className={styles.root}>
      <p className={`sk-text-body-medium-regular ${styles.lead}`}>{podcast.summary}</p>

      <figure className={styles.figure}>
        <VideoPlayer
          className={styles.player}
          durationSeconds={durationSeconds}
          currentTime={jump}
          seekKey={jumpKey}
          artwork={<PodcastArtwork title={topic.title} episode={podcast.episodeLabel} />}
          onSeek={(s) => {
            setT(s);
            saveResumePosition(topicId, s);
          }}
          onPlaybackAdvance={(from, to) => {
            setT(to);
            playback.advance(from, to);
          }}
          onPlay={(at) => {
            // Pressing Play answers the resume banner: it must not reappear as the position saves.
            setResumeHandled(true);
            track("video_play", { ...playEvent, at });
          }}
          onPause={(at, reason) => {
            playback.flush();
            if (reason === "end") clearResumePosition(topicId);
            else saveResumePosition(topicId, at);
            track(reason === "end" ? "video_complete" : "video_pause", { ...playEvent, at });
          }}
          onRestart={() => track("video_restart", { topicId, from: durationSeconds })}
        />
        <figcaption className={`sk-text-body-small-regular ${styles.caption}`}>
          {podcast.episodeLabel} · {secondsToTs(durationSeconds)} · {podcast.host}
          {podcast.guest ? ` with ${podcast.guest}` : ""}
        </figcaption>
      </figure>

      {showResume ? (
        <ResumeBanner
          seconds={storedResume}
          onResume={() => {
            jumpTo(storedResume);
            setResumeHandled(true);
          }}
          onStartOver={() => {
            jumpTo(0);
            clearResumePosition(topicId);
            setResumeHandled(true);
          }}
        />
      ) : null}

      {/* Chapters behave like transcript lines: click to seek. */}
      <section
        data-invented="chapters: no chapter field or click-to-seek on the Open edX video block"
        className={styles.chapters}
      >
        <h2 className={`sk-text-title-medium-semibold ${styles.chaptersTitle}`}>In this episode</h2>
        <ul className={styles.chapterList}>
          {podcast.chapters.map((c) => {
            const [m, sec] = c.ts.split(":").map(Number);
            const at = m * 60 + sec;
            const active = t >= at;
            return (
              <li key={c.ts}>
                <button
                  type="button"
                  onClick={() => jumpTo(at)}
                  className={cn(styles.chapter, active ? styles.chapterActive : styles.chapterIdle)}
                >
                  <span
                    className={cn("sk-text-body-small-medium", styles.chapterTs, active ? styles.chapterTextActive : styles.chapterTsIdle)}
                  >
                    {c.ts}
                  </span>
                  <span
                    className={cn("sk-text-body-medium-regular", active ? styles.chapterTextActive : styles.chapterLabelIdle)}
                  >
                    {c.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* No "completes at 90%" line and no Mark as Complete: the podcast completes by itself once
          90% has been played, and the toast says so (BR-01; the button only when playback isn't
          measured, Nelson 21 Oct 2026). */}
    </div>
  );
}

/** The episode artwork of the DS Podcast-Player: "Podcast", the episode title and the episode tile. */
function PodcastArtwork({ title, episode }: { title: string; episode: string }) {
  return (
    <div className={styles.art}>
      <span className={`sk-text-headline-small-semibold ${styles.artKicker}`}>Podcast</span>
      <span className={`sk-text-body-medium-regular ${styles.artTitle}`}>{title}</span>
      <span className={styles.artTile}>
        <Icon icon={Mic} size={40} />
        <span className="sk-text-body-medium-semibold">{episode}</span>
      </span>
    </div>
  );
}
