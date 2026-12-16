/**
 * When the video topic docks (shrinks) and when its header scrolls away.
 * Nelson, 10 Dec 2026: the player shrinks only for a learner scroll of the panel
 * (wheel, touch, keyboard). Page entry, a tab change and programmatic scroll
 * (transcript auto-follow included) leave the dock state alone. The header hides
 * with that same gesture and comes back only once the list is at the top again.
 */

/** Dock past this many px; undock only back at the top. */
export const VIDEO_DOCK_AFTER_PX = 8;

export interface DockScroll {
  /** True only while a wheel, touch or key from the learner is in progress. */
  userGesture: boolean;
  scrollTop: number;
  prevScrollTop: number | null;
  /** The text box grew (the player just shrank) and the browser clamped scrollTop. */
  clientGrew: boolean;
  docked: boolean;
}

/** Dock state after a scroll event. A programmatic scroll does not dock or undock. */
export function dockAfterScroll(s: DockScroll): boolean {
  if (!s.userGesture) return s.docked;
  if (s.scrollTop > VIDEO_DOCK_AFTER_PX) return true;
  if (s.scrollTop <= 0 && s.prevScrollTop != null && s.prevScrollTop > 0 && !s.clientGrew) return false;
  return s.docked;
}

export function dockAfterWheel(s: { deltaY: number; atTop: boolean; docked: boolean }): boolean {
  if (s.deltaY > 0) return true;
  if (s.deltaY < 0 && s.atTop) return false;
  return s.docked;
}

/** `deltaY` is finger-up positive (the list moves down), matching a wheel. */
export function dockAfterTouch(s: { deltaY: number; atTop: boolean; docked: boolean }): boolean {
  if (s.deltaY > VIDEO_DOCK_AFTER_PX) return true;
  if (s.deltaY < -VIDEO_DOCK_AFTER_PX && s.atTop) return false;
  return s.docked;
}

export function dockAfterKey(s: {
  key: string;
  atTop: boolean;
  docked: boolean;
  inField: boolean;
  onControl: boolean;
}): boolean {
  if (s.inField) return s.docked;
  const down =
    s.key === "ArrowDown" || s.key === "PageDown" || s.key === "End" || (s.key === " " && !s.onControl);
  const up = s.key === "ArrowUp" || s.key === "PageUp" || s.key === "Home";
  if (down) return true;
  if (up && s.atTop) return false;
  return s.docked;
}

/**
 * How far a scroll key moves the header. Infinity hides or reveals it in one press.
 * Null for a key that does not scroll.
 */
export function headerKeyDelta(key: string): number | null {
  if (key === "ArrowDown" || key === "PageDown" || key === "End" || key === " ") return Number.POSITIVE_INFINITY;
  if (key === "ArrowUp" || key === "PageUp" || key === "Home") return Number.NEGATIVE_INFINITY;
  return null;
}

export interface HeaderHideInput {
  hide: number;
  full: number;
  /** Positive scrolls the panel down (the header hides). */
  deltaY: number;
  atTop: boolean;
}

export interface HeaderHideResult {
  hide: number;
  /** The gesture moved the header, so the list underneath should not also scroll. */
  consumed: boolean;
}

/** Header offset while the learner scrolls. Programmatic list movement never calls this. */
export function nextTopicHeaderHide(s: HeaderHideInput): HeaderHideResult {
  const full = Math.max(0, s.full);
  const hide = Math.min(Math.max(0, s.hide), full);
  if (s.deltaY === Number.POSITIVE_INFINITY) {
    return hide < full ? { hide: full, consumed: true } : { hide, consumed: false };
  }
  if (s.deltaY === Number.NEGATIVE_INFINITY) {
    return s.atTop && hide > 0 ? { hide: 0, consumed: true } : { hide, consumed: false };
  }
  if (s.deltaY > 0 && hide < full) {
    const room = full - hide;
    if (s.deltaY <= room) return { hide: hide + s.deltaY, consumed: true };
    return { hide: full, consumed: false };
  }
  if (s.deltaY < 0 && s.atTop && hide > 0) {
    const room = hide;
    if (-s.deltaY <= room) return { hide: hide + s.deltaY, consumed: true };
    return { hide: 0, consumed: false };
  }
  return { hide, consumed: false };
}

/**
 * The tab panel under an undocked player keeps at least this much height: the Language row,
 * about three transcript lines and the like/dislike row. Without it a 50dvh player on a short
 * screen (1280×800) left the transcript list 8px tall until the learner scrolled (16 Dec 2026).
 */
export const VIDEO_PANEL_MIN_PX = 192;

/**
 * Height cap (px) for the undocked player so the panel under it keeps `minPanel`. The player
 * and the panel share one fixed column, so the player gives up exactly what the panel lacks,
 * never below `floor` (the docked height). A tall screen gets a cap above the player's own
 * height, which the full-height rule (50dvh, 16:9) then wins.
 */
export function undockedVideoCap(s: {
  playerHeight: number;
  panelHeight: number;
  minPanel?: number;
  floor: number;
}): number {
  const min = s.minPanel ?? VIDEO_PANEL_MIN_PX;
  return Math.max(s.floor, Math.round(s.playerHeight + s.panelHeight - min));
}
