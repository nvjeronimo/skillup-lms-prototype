import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Check } from "lucide-react";
import { TopicActionBar } from "@/components/molecules/TopicActionBar";
import {
  ORA_BADGES,
  OraBadge,
  oraBadgeCatalog,
  oraReviewsCompleted,
  oraReviewsProgress,
  oraStepDone,
  oraTemplateBadge,
} from "@/components/views/oraBadges";

function htmlOf(node: ReactElement): string {
  return renderToStaticMarkup(node);
}

describe("ORA badge descriptors", () => {
  it("maps every step and action badge, with a check only on a completed step", () => {
    const byId = Object.fromEntries(oraBadgeCatalog().map((item) => [item.id, item.badge]));

    expect(byId.Complete).toEqual({ label: "Complete", color: "success", leftIcon: Check });
    expect(byId["N completed"]).toEqual({
      label: "1 completed",
      color: "success",
      leftIcon: Check,
    });
    expect(byId["0 completed"]).toEqual({
      label: "0 completed",
      color: "success",
      leftIcon: Check,
    });
    expect(byId["N of M completed"]).toEqual({ label: "1 of 3 completed", color: "brand" });
    expect(byId["In progress"]).toEqual(ORA_BADGES.inProgress);
    expect(byId["Not available"]).toEqual({ label: "Not available", color: "gray" });
    expect(byId.Waiting).toEqual({ label: "Waiting", color: "yellow" });
    expect(byId.Closed).toEqual({ label: "Closed", color: "red" });
    expect(byId.Cancelled).toEqual({ label: "Cancelled", color: "red" });
    expect(byId["Peer-graded project"]).toEqual({ label: "Peer-graded project", color: "brand" });
    expect(byId["Graded by the course team"]).toEqual({
      label: "Graded by the course team",
      color: "brand",
    });
    expect(byId["Self-assessed project"]).toEqual({
      label: "Self-assessed project",
      color: "brand",
    });
  });

  it("does not infer the check from the colour, and never uses the strong green accent", () => {
    for (const { badge } of oraBadgeCatalog()) {
      expect(badge.color).not.toBe("green");
      expect(oraStepDone(badge)).toBe(badge.leftIcon === Check);
    }
    // Success without a check is the header status, not a finished step row.
    expect(oraStepDone({ label: "Marked as completed", color: "success" })).toBe(false);
    expect(oraStepDone(oraReviewsCompleted(0))).toBe(true);
    expect(oraStepDone(oraReviewsProgress(0, 2))).toBe(false);
    expect(oraTemplateBadge("Peer-graded project").leftIcon).toBeUndefined();
  });
});

describe("ORA badge rendering", () => {
  it("renders each descriptor through Badge Soft sm, icon only when leftIcon is set", () => {
    for (const { badge } of oraBadgeCatalog()) {
      const html = htmlOf(createElement(OraBadge, { badge }));
      expect(html).toContain(badge.label);
      expect(html).toContain("soft");
      expect(html).not.toContain("softGreen");
      if (badge.leftIcon) {
        expect(html).toContain("<svg");
        expect(html).toContain("iconSm");
      } else {
        expect(html).not.toContain("<svg");
        expect(html).toContain("labelSm");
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
