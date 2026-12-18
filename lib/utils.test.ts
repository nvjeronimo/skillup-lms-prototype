import { describe, expect, it } from "vitest";
import { formatTabCount } from "./utils";

describe("formatTabCount", () => {
  it("shows counts up to 99 as they are", () => {
    expect(formatTabCount(0)).toBe("0");
    expect(formatTabCount(7)).toBe("7");
    expect(formatTabCount(99)).toBe("99");
  });

  it("caps three-digit counts at 99+ so the phone tab row fits", () => {
    expect(formatTabCount(100)).toBe("99+");
    expect(formatTabCount(128)).toBe("99+");
  });
});
