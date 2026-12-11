import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");

describe("studio sidebar", () => {
  it("gives the expanded panel a transparent border and the studio shadow", () => {
    const css = read("../components/organisms/Sidebar.module.css");
    const blocks = [...css.matchAll(/:global\(\[data-direction="studio"\]\) \.panelDesktop\s*\{[^}]*\}/g)].map(
      (m) => m[0],
    );
    const borderless = blocks.find((block) => /border-color:\s*transparent/.test(block));
    expect(borderless).toBeTruthy();
    expect(borderless).toMatch(/box-shadow:\s*var\(--sk-shadow-studio\)/);
  });
});
