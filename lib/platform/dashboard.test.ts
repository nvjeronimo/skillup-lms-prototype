import { describe, expect, it } from "vitest";
import { dashboardDue } from "./dashboard";
import { hasGluedTypePrefix } from "@/lib/topic-title";

describe("dashboard due this week", () => {
  it("does not glue a content type to the front of a due title", () => {
    expect(dashboardDue.length).toBeGreaterThan(0);
    for (const item of dashboardDue) {
      expect(hasGluedTypePrefix(item.title), item.title).toBe(false);
    }
    expect(dashboardDue.map((item) => item.title)).toContain("Research foundations (Graded quiz)");
  });
});
