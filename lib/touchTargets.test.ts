import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");

function rule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return css.match(new RegExp(escaped + "\\s*\\{[^}]*\\}"))?.[0] ?? "";
}

describe("phone touch targets", () => {
  it("gives topic tabs a 44px floor under larger targets", () => {
    const tabs = read("../components/organisms/ContentTabs.module.css");
    const panel = read("../components/molecules/PanelTabs.module.css");
    for (const css of [tabs, panel]) {
      const hit = rule(css, ':global([data-large-targets]) .tab');
      expect(hit).toMatch(/min-height:\s*44px/);
    }
  });

  it("keeps the 32px topbar band inside the 6px gap", () => {
    const css = read("../components/organisms/CoursePlayerTopbar.module.css");
    const band = rule(css, ".small::before");
    expect(rule(css, ".small")).toMatch(/width:\s*32px/);
    expect(band).toMatch(/left:\s*-3px/);
    expect(band).toMatch(/right:\s*-3px/);
  });

  it("widens the phone account hit band up to the 6px gap beside it", () => {
    const css = read("../components/molecules/DemoControlsMenu.module.css");
    const band = rule(css, ".triggerCompact::before");
    // 24px avatar + 6px each side. 10px would paint over the close button.
    expect(band).toMatch(/left:\s*-6px/);
    expect(band).toMatch(/right:\s*-6px/);
    expect(band).toMatch(/top:\s*-10px/);
    expect(band).toMatch(/bottom:\s*-10px/);
  });

  it("gives the licence link a hit band at least 24px tall", () => {
    const footer = read("../components/molecules/VideoChromeFooter.module.css");
    const feedback = read("../components/molecules/ContentFeedback.module.css");
    expect(rule(footer, ":global([data-large-targets]) .licenceLink::before")).toMatch(/height:\s*24px/);
    expect(rule(feedback, ":global([data-large-targets]) .licence::before")).toMatch(/height:\s*24px/);
  });

  it("keeps adjacent video-control hit bands from overlapping", () => {
    const css = read("../components/organisms/VideoPlayer.module.css");
    const band = rule(css, "[data-large-targets] .action::before");
    expect(band).toMatch(/left:\s*-1px/);
    expect(band).toMatch(/right:\s*-1px/);
    expect(band).toMatch(/bottom:\s*-6px/);
  });
});
