import { describe, expect, it } from "vitest";
import {
  VIDEO_DOCK_AFTER_PX,
  dockAfterKey,
  dockAfterScroll,
  dockAfterTouch,
  dockAfterWheel,
  nextTopicHeaderHide,
  transcriptMinHeight,
  TRANSCRIPT_MIN_TEXT_LINES,
  undockedVideoCap,
} from "./playerVideoDock";

describe("dockAfterScroll", () => {
  it("does not dock on page entry or any other programmatic scroll", () => {
    expect(
      dockAfterScroll({
        userGesture: false,
        scrollTop: 40,
        prevScrollTop: 0,
        clientGrew: false,
        docked: false,
      }),
    ).toBe(false);
  });

  it("does not undock when programmatic scroll returns to the top (auto-follow)", () => {
    expect(
      dockAfterScroll({
        userGesture: false,
        scrollTop: 0,
        prevScrollTop: 120,
        clientGrew: false,
        docked: true,
      }),
    ).toBe(true);
  });

  it("docks once a learner scroll passes the hysteresis", () => {
    expect(
      dockAfterScroll({
        userGesture: true,
        scrollTop: VIDEO_DOCK_AFTER_PX + 1,
        prevScrollTop: 0,
        clientGrew: false,
        docked: false,
      }),
    ).toBe(true);
  });

  it("stays full at or under the hysteresis", () => {
    expect(
      dockAfterScroll({
        userGesture: true,
        scrollTop: VIDEO_DOCK_AFTER_PX,
        prevScrollTop: 0,
        clientGrew: false,
        docked: false,
      }),
    ).toBe(false);
  });

  it("undocks when the learner scrolls back to the top", () => {
    expect(
      dockAfterScroll({
        userGesture: true,
        scrollTop: 0,
        prevScrollTop: 24,
        clientGrew: false,
        docked: true,
      }),
    ).toBe(false);
  });

  it("does not undock when the text box grew and the browser clamped scrollTop", () => {
    expect(
      dockAfterScroll({
        userGesture: true,
        scrollTop: 0,
        prevScrollTop: 24,
        clientGrew: true,
        docked: true,
      }),
    ).toBe(true);
  });
});

describe("dockAfterWheel", () => {
  it("docks on a downward wheel even before the list can scroll", () => {
    expect(dockAfterWheel({ deltaY: 12, atTop: true, docked: false })).toBe(true);
  });

  it("undocks on an upward wheel only at the top", () => {
    expect(dockAfterWheel({ deltaY: -12, atTop: true, docked: true })).toBe(false);
    expect(dockAfterWheel({ deltaY: -12, atTop: false, docked: true })).toBe(true);
  });

  it("ignores a wheel that does not move", () => {
    expect(dockAfterWheel({ deltaY: 0, atTop: true, docked: false })).toBe(false);
  });
});

describe("dockAfterTouch", () => {
  it("docks when the finger moves up past 8px", () => {
    expect(dockAfterTouch({ deltaY: 9, atTop: true, docked: false })).toBe(true);
    expect(dockAfterTouch({ deltaY: 8, atTop: true, docked: false })).toBe(false);
  });

  it("undocks when the finger moves down past 8px and the list is at the top", () => {
    expect(dockAfterTouch({ deltaY: -9, atTop: true, docked: true })).toBe(false);
    expect(dockAfterTouch({ deltaY: -9, atTop: false, docked: true })).toBe(true);
  });
});

describe("dockAfterKey", () => {
  it("docks on a downward scroll key in the panel", () => {
    expect(
      dockAfterKey({ key: "ArrowDown", atTop: true, docked: false, inField: false, onControl: false }),
    ).toBe(true);
    expect(dockAfterKey({ key: " ", atTop: false, docked: false, inField: false, onControl: false })).toBe(
      true,
    );
  });

  it("does not dock from a field or from Space on a control", () => {
    expect(
      dockAfterKey({ key: "ArrowDown", atTop: true, docked: false, inField: true, onControl: false }),
    ).toBe(false);
    expect(dockAfterKey({ key: " ", atTop: true, docked: false, inField: false, onControl: true })).toBe(
      false,
    );
  });

  it("undocks on an upward scroll key only at the top", () => {
    expect(
      dockAfterKey({ key: "ArrowUp", atTop: true, docked: true, inField: false, onControl: false }),
    ).toBe(false);
    expect(
      dockAfterKey({ key: "Home", atTop: false, docked: true, inField: false, onControl: false }),
    ).toBe(true);
  });

  it("ignores keys that do not scroll", () => {
    expect(
      dockAfterKey({ key: "Enter", atTop: true, docked: false, inField: false, onControl: false }),
    ).toBe(false);
  });
});

describe("nextTopicHeaderHide", () => {
  it("hides the header with a downward scroll before the list moves", () => {
    expect(nextTopicHeaderHide({ hide: 0, full: 80, deltaY: 30, atTop: true })).toEqual({
      hide: 30,
      consumed: true,
    });
  });

  it("lets the list scroll once the header is gone", () => {
    expect(nextTopicHeaderHide({ hide: 80, full: 80, deltaY: 20, atTop: false })).toEqual({
      hide: 80,
      consumed: false,
    });
  });

  it("finishes hiding and lets a large downward gesture also scroll the list", () => {
    expect(nextTopicHeaderHide({ hide: 70, full: 80, deltaY: 40, atTop: false })).toEqual({
      hide: 80,
      consumed: false,
    });
  });

  it("reveals the header on an upward gesture only when the list is at the top", () => {
    expect(nextTopicHeaderHide({ hide: 80, full: 80, deltaY: -20, atTop: false })).toEqual({
      hide: 80,
      consumed: false,
    });
    expect(nextTopicHeaderHide({ hide: 80, full: 80, deltaY: -20, atTop: true })).toEqual({
      hide: 60,
      consumed: true,
    });
  });

  it("jumps the header fully away or back on a scroll key", () => {
    expect(
      nextTopicHeaderHide({ hide: 0, full: 80, deltaY: Number.POSITIVE_INFINITY, atTop: true }),
    ).toEqual({ hide: 80, consumed: true });
    expect(
      nextTopicHeaderHide({ hide: 80, full: 80, deltaY: Number.NEGATIVE_INFINITY, atTop: true }),
    ).toEqual({ hide: 0, consumed: true });
    expect(
      nextTopicHeaderHide({ hide: 80, full: 80, deltaY: Number.NEGATIVE_INFINITY, atTop: false }),
    ).toEqual({ hide: 80, consumed: false });
  });
});

describe("undockedVideoCap", () => {
  it("leaves the 50dvh player alone when the list already has two lines", () => {
    expect(undockedVideoCap({ playerHeight: 500, linesHeight: 120, minLines: 60, floor: 240 })).toBeGreaterThan(500);
  });

  it("takes from the player only what the list lacks (1280×800: 400 player, 8 list)", () => {
    expect(undockedVideoCap({ playerHeight: 400, linesHeight: 8, minLines: 60, floor: 240 })).toBe(348);
  });

  it("never goes below the docked height", () => {
    expect(undockedVideoCap({ playerHeight: 250, linesHeight: 0, minLines: 60, floor: 240 })).toBe(240);
  });
});

describe("transcriptMinHeight", () => {
  it("reaches the second cue's first line when the first cue is one line", () => {
    expect(TRANSCRIPT_MIN_TEXT_LINES).toBe(2);
    expect(
      transcriptMinHeight({
        cues: [{ top: 8, height: 24 }, { top: 52, height: 48 }],
        lineHeight: 24,
        paddingBottom: 4,
      }),
    ).toBe(52 + 24 + 4);
  });

  it("stops inside the first cue when it wraps onto two lines", () => {
    expect(
      transcriptMinHeight({
        cues: [{ top: 8, height: 48 }, { top: 76, height: 24 }],
        lineHeight: 24,
        paddingBottom: 4,
      }),
    ).toBe(8 + 48 + 4);
  });
});
