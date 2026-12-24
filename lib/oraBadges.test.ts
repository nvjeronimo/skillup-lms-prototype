import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TopicActionBar } from "@/components/molecules/TopicActionBar";
import {
  ORA_BADGES,
  OraBadge,
  oraBadgeCatalog,
  oraAccVisualState,
  oraGradeHeading,
  oraGradeVisualState,
  oraReviewsCompleted,
  oraReviewsProgress,
  oraStepDone,
  oraTemplateBadge,
} from "@/components/views/oraBadges";

function htmlOf(node: ReactElement): string {
  return renderToStaticMarkup(node);
}

describe("ORA badge descriptors", () => {
  it("maps every step and action badge to Nelson's showcase, with no icon", () => {
    const byId = Object.fromEntries(oraBadgeCatalog().map((item) => [item.id, item.badge]));

    expect(byId.Complete).toEqual({
      label: "Complete",
      color: "success",
      variant: "soft",
      done: true,
    });
    expect(byId["1 of 1 completed"]).toEqual({
      label: "1 of 1 completed",
      color: "success",
      variant: "modern",
      done: true,
    });
    expect(byId["3 of 3 completed"]).toEqual({
      label: "3 of 3 completed",
      color: "success",
      variant: "modern",
      done: true,
    });
    expect(byId["0 of 3 completed"]).toEqual({
      label: "0 of 3 completed",
      color: "success",
      variant: "modern",
      done: true,
    });
    expect(byId["N of M completed"]).toEqual({
      label: "1 of 3 completed",
      color: "brand",
      variant: "modern",
    });
    expect(byId["0 of 1 completed"]).toEqual({
      label: "0 of 1 completed",
      color: "brand",
      variant: "modern",
    });
    expect(byId["In progress"]).toEqual(ORA_BADGES.inProgress);
    expect(byId["Not available"]).toEqual({
      label: "Not available",
      color: "gray",
      variant: "soft",
    });
    expect(byId.Waiting).toEqual({ label: "Waiting", color: "yellow", variant: "soft" });
    expect(byId.Closed).toEqual({ label: "Closed", color: "red", variant: "soft" });
    expect(byId.Cancelled).toEqual({ label: "Cancelled", color: "error", variant: "soft" });
    expect(byId["Peer-graded project"]).toEqual({
      label: "Peer-graded project",
      color: "brand",
      variant: "soft",
    });
    expect(byId["Graded by the course team"]).toEqual({
      label: "Graded by the course team",
      color: "brand",
      variant: "soft",
    });
    expect(byId["Self-assessed project"]).toEqual({
      label: "Self-assessed project",
      color: "brand",
      variant: "soft",
    });
  });

  it("marks finished steps with done, not colour, and never uses the strong green accent", () => {
    for (const { badge } of oraBadgeCatalog()) {
      expect(badge.color).not.toBe("green");
      expect(oraStepDone(badge)).toBe(badge.done === true);
      expect(badge).not.toHaveProperty("leftIcon");
    }
    expect(oraStepDone({ label: "Marked as completed", color: "success", variant: "soft" })).toBe(
      false,
    );
    expect(oraStepDone(oraReviewsCompleted(0, 3))).toBe(true);
    expect(oraStepDone(oraReviewsProgress(0, 2))).toBe(false);
    expect(oraStepDone(ORA_BADGES.complete)).toBe(true);
    expect(oraTemplateBadge("Peer-graded project").done).toBeUndefined();
  });
});

describe("ORA accordion visual state", () => {
  it("maps every step badge to a distinct data-ora-state", () => {
    expect(oraAccVisualState(ORA_BADGES.complete)).toBe("done");
    expect(oraAccVisualState(oraReviewsCompleted(0, 3))).toBe("done");
    expect(oraAccVisualState(ORA_BADGES.inProgress)).toBe("active");
    expect(oraAccVisualState(oraReviewsProgress(1, 3))).toBe("active");
    expect(oraAccVisualState(ORA_BADGES.waiting)).toBe("waiting");
    expect(oraAccVisualState(ORA_BADGES.notAvailable)).toBe("locked");
    expect(oraAccVisualState(ORA_BADGES.closed)).toBe("closed");
    expect(oraAccVisualState(ORA_BADGES.cancelled)).toBe("cancelled");
    expect(oraAccVisualState(undefined, "idle")).toBe("idle");
  });

  it("maps the grade row to done, waiting, cancelled or idle", () => {
    expect(oraGradeVisualState({ graded: true, cancelled: false, waiting: false })).toBe("done");
    expect(oraGradeVisualState({ graded: false, cancelled: false, waiting: true })).toBe("waiting");
    expect(oraGradeVisualState({ graded: false, cancelled: true, waiting: false })).toBe(
      "cancelled",
    );
    expect(oraGradeVisualState({ graded: false, cancelled: false, waiting: false })).toBe("idle");
  });
});

describe("ORA badge rendering", () => {
  it("renders each descriptor through Badge sm with no icon, Modern only where specified", () => {
    for (const { badge } of oraBadgeCatalog()) {
      const html = htmlOf(createElement(OraBadge, { badge }));
      expect(html).toContain(badge.label);
      expect(html).toContain("labelSm");
      expect(html).not.toContain("<svg");
      expect(html).not.toContain("softGreen");
      expect(html).not.toContain("iconSm");
      if (badge.variant === "modern") {
        expect(html).toContain("modern");
        expect(html).toContain("stroked");
      } else {
        expect(html).toContain("soft");
        expect(html).not.toContain("stroked");
      }
    }
  });

  it("renders Marked as completed as a text-only Soft success badge", () => {
    const html = htmlOf(createElement(TopicActionBar, { state: "completed" }));
    expect(html).toContain("Marked as completed");
    expect(html).toContain("softSuccess");
    expect(html).toContain("labelSm");
    expect(html).not.toContain("<svg");
    expect(html).not.toContain("softGreen");
    expect(html).not.toContain("stroked");
  });
});

describe("Your grade heading", () => {
  const base = { submitted: false, stepsDone: false, cancelled: false, score: null, max: 20 };
  const read = (opts: Partial<Parameters<typeof oraGradeHeading>[0]>) => {
    const { label, badge } = oraGradeHeading({ ...base, ...opts });
    return [label, badge?.label, badge?.color];
  };

  it("follows Open edX from the first visit to the grade", () => {
    expect(read({})).toEqual(["Your grade", "Not started", "gray"]);
    expect(read({ submitted: true })).toEqual(["Your grade", "Not completed", "gray"]);
    expect(read({ submitted: true, stepsDone: true })).toEqual([
      "Your grade",
      "Waiting for assessments",
      "yellow",
    ]);
  });

  it("names the staff grade when that is what the learner waits for", () => {
    expect(read({ submitted: true, stepsDone: true, waitingFor: "staff grade" })).toEqual([
      "Your grade",
      "Waiting for staff grade",
      "yellow",
    ]);
  });

  it("shows no badge with a grade, whatever the score", () => {
    for (const score of [0, 6, 20])
      expect(read({ submitted: true, stepsDone: true, score })).toEqual([
        `Your grade: ${score} out of 20`,
        undefined,
        undefined,
      ]);
  });

  it("reads zero when the submission is cancelled, even after a grade", () => {
    expect(read({ submitted: true, cancelled: true, score: 17 })[0]).toBe(
      "Your grade: 0 out of 20",
    );
  });
});
