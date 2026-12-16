import { describe, expect, it } from "vitest";
import {
  VIDEO_DOCK_AFTER_PX,
  dockAfterKey,
  dockAfterScroll,
  dockAfterTouch,
  dockAfterWheel,
  nextTopicHeaderHide,
  undockedVideoCap,
  VIDEO_PANEL_MIN_PX,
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
  it("1280×800 (400 player, 12 panel): the floor wins, the panel gets 172", () => {
    expect(undockedVideoCap({ playerHeight: 400, panelHeight: 12, floor: 240 })).toBe(240);
  });

  it("gives the panel its minimum when the player can spare it", () => {
    expect(undockedVideoCap({ playerHeight: 450, panelHeight: 126, floor: 240 })).toBe(450 + 126 - VIDEO_PANEL_MIN_PX);
  });

  it("never goes below the docked height", () => {
    expect(undockedVideoCap({ playerHeight: 360, panelHeight: 36, floor: 240 })).toBe(240);
  });

  it("is above the player when the panel already has room, so 50dvh still wins", () => {
    expect(undockedVideoCap({ playerHeight: 400, panelHeight: 400, floor: 240 })).toBeGreaterThan(400);
  });
});
