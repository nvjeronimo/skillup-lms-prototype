import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import buttonStyles from "@/components/atoms/Button.module.css";
import { TopicFooterNav, type TopicFooterNavProps } from "@/components/organisms/TopicFooterNav";

/**
 * Mobile player footer, confirmed by Nelson on 9 Dec 2026.
 * Compact (under 768px): Previous is an icon-only button named "Previous",
 * the centre is the counter only, and Next keeps the word "Next" plus an arrow.
 * The sm controls are 36px in the DS; larger touch targets default on at ≤767px,
 * so they measure 44px. Tablet and desktop keep the word "Previous" and the title.
 */

const TITLE = "Introduction to the DMAIC methodology";

function renderNav(props: Partial<TopicFooterNavProps> = {}) {
  return renderToStaticMarkup(
    React.createElement(TopicFooterNav, {
      position: 7,
      total: 15,
      title: TITLE,
      ...props,
    }),
  );
}

/** Text a reader sees: attributes (including aria-label) are not part of it. */
function visibleText(html: string) {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function buttons(html: string) {
  return [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].map((match) => ({
    attrs: match[1] ?? "",
    inner: match[2] ?? "",
    text: (match[2] ?? "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  }));
}

/** The disabled attribute, not a class name that happens to contain "disabled". */
function isDisabled(attrs: string) {
  return /(?:^|\s)disabled(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?(?:\s|$)/.test(attrs);
}

function previousButton(html: string) {
  return buttons(html).find((button) => button.attrs.includes('aria-label="Previous"'));
}

function nextButton(html: string) {
  return buttons(html).find(
    (button) => button.text === "Next" || button.text.startsWith("Go to next "),
  );
}

function readRepo(path: string) {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
}

describe("mobile footer standard (Nelson, 9 Dec 2026)", () => {
  it("shows an icon-only Previous, the counter, and Next with an arrow", () => {
    const html = renderNav({ compact: true });
    const previous = previousButton(html);
    const next = nextButton(html);

    expect(previous).toBeDefined();
    expect(previous?.text).toBe("");
    expect(previous?.inner.match(/<svg\b/g)).toHaveLength(1);
    expect(visibleText(html)).toBe("7 of 15 Next");
    expect(visibleText(html)).not.toContain(TITLE);
    expect(html.match(/<svg\b/g)).toHaveLength(2);
    expect(next?.text).toBe("Next");
    expect(next?.inner.match(/<svg\b/g)).toHaveLength(1);
    expect(buttons(html)).toHaveLength(2);
  });

  it("keeps Previous as text and shows the topic title on tablet and desktop", () => {
    const html = renderNav({ compact: false });

    expect(visibleText(html)).toBe(`Previous 7 of 15 ${TITLE} Next`);
    expect(previousButton(html)).toBeUndefined();
    expect(html).toContain(">Previous<");
  });

  it("omits Previous entirely on a course package", () => {
    const html = renderNav({ compact: true, showPrevious: false });

    expect(buttons(html)).toHaveLength(1);
    expect(html).not.toContain("Previous");
    expect(visibleText(html)).toBe("7 of 15 Next");
  });

  it("disables Previous on the first topic and leaves Next enabled", () => {
    const html = renderNav({ compact: true, position: 1, total: 15, previousDisabled: true });
    const previous = previousButton(html);
    const next = nextButton(html);

    expect(previous && isDisabled(previous.attrs)).toBe(true);
    expect(next && isDisabled(next.attrs)).toBe(false);
    expect(visibleText(html)).toBe("1 of 15 Next");
  });

  it("disables Next on the last topic and leaves Previous enabled", () => {
    const html = renderNav({ compact: true, position: 15, total: 15, nextDisabled: true });
    const previous = previousButton(html);
    const next = nextButton(html);

    expect(next && isDisabled(next.attrs)).toBe(true);
    expect(previous && isDisabled(previous.attrs)).toBe(false);
    expect(visibleText(html)).toBe("15 of 15 Next");
  });

  it("uses Secondary until the topic is complete, then Primary", () => {
    const pending = renderNav({ compact: true, topicComplete: false });
    const done = renderNav({ compact: true, topicComplete: true });
    const pendingNext = nextButton(pending);
    const doneNext = nextButton(done);

    expect(pendingNext?.attrs).toContain(buttonStyles.brandSecondary);
    expect(pendingNext?.attrs).not.toContain(buttonStyles.brandPrimary);
    expect(doneNext?.attrs).toContain(buttonStyles.brandPrimary);
    expect(doneNext?.attrs).not.toContain(buttonStyles.brandSecondary);
    expect(visibleText(done)).toBe("7 of 15 Next");
  });

  it("hides the module caption and says Go to next Module", () => {
    const html = renderNav({ compact: true, milestone: "Module", position: 9, total: 9 });

    expect(visibleText(html)).toBe("9 of 9 Go to next Module");
    expect(html).not.toContain("Module completed");
    expect(nextButton(html)?.text).toBe("Go to next Module");
    expect(previousButton(html)?.text).toBe("");
  });

  it("hides the course caption and says Go to next Course", () => {
    const html = renderNav({ compact: true, milestone: "Course", position: 9, total: 9 });

    expect(visibleText(html)).toBe("9 of 9 Go to next Course");
    expect(html).not.toContain("Course completed");
    expect(nextButton(html)?.text).toBe("Go to next Course");
  });

  it("shows the milestone caption beside the text Previous when not compact", () => {
    const moduleHtml = renderNav({ compact: false, milestone: "Module", position: 9, total: 9 });
    const courseHtml = renderNav({ compact: false, milestone: "Course", position: 9, total: 9 });

    expect(visibleText(moduleHtml)).toContain("Module completed");
    expect(visibleText(moduleHtml)).toContain("Previous");
    expect(visibleText(moduleHtml)).toContain("Go to next Module");
    expect(visibleText(courseHtml)).toContain("Course completed");
    expect(visibleText(courseHtml)).toContain("Go to next Course");
  });

  it("measures 44px on mobile because the sm control is raised by the large-targets default", () => {
    const html = renderNav({ compact: true });
    const previous = previousButton(html);
    const next = nextButton(html);
    const buttonCss = readRepo("components/atoms/Button.module.css");
    const globals = readRepo("app/globals.css");
    const layout = readRepo("app/layout.tsx");
    const store = readRepo("lib/store.ts");
    const footerCss = readRepo("components/organisms/TopicFooterNav.module.css");
    const progressionCss = readRepo("components/organisms/CourseProgressionButton.module.css");

    // Previous is the sm icon square (36×36 in the DS). Next is the sm text button (36 tall).
    expect(buttonCss).toMatch(
      /:where\(\.squareSm\):is\(button, a\)\s*\{[^}]*height:\s*36px;\s*width:\s*36px;/,
    );
    expect(buttonCss).toMatch(/:where\(\.sm\):is\(button, a\)\s*\{[^}]*height:\s*36px;/);
    expect(previous?.attrs).toContain(buttonStyles.squareSm);
    expect(next?.attrs).toContain(buttonStyles.sm);
    expect(next?.attrs).not.toContain(buttonStyles.squareSm);

    // Those buttons are not the controls the 44px rule opts out of.
    expect(previous?.attrs).not.toContain("sk-link-button");
    expect(previous?.attrs).not.toContain("data-hit-band");
    expect(next?.attrs).not.toContain("sk-link-button");
    // globals.css opts `p > button` out of the 44px floor. The footer buttons are not in a paragraph.
    expect(html).not.toMatch(/<p\b[^>]*>(?:(?!<\/p>)[\s\S])*<button\b/);

    const largeTargets = globals.match(/\[data-large-targets\] button,[\s\S]*?\}/);
    expect(largeTargets?.[0]).toMatch(/min-height:\s*44px;/);
    expect(largeTargets?.[0]).toMatch(/min-width:\s*44px;/);

    // No stored choice: on at ≤767px, before paint and after hydration.
    expect(layout).toContain("matchMedia('(max-width: 767px)')");
    expect(layout).toContain("setAttribute('data-large-targets','')");
    expect(store).toMatch(/export const MOBILE_MAX_WIDTH = 767;/);

    // Footer CSS must not pin the controls back down to 36 with !important.
    expect(footerCss).not.toMatch(/min-(?:height|width)\s*:\s*(?:3[0-9]|[0-3]?\d)px\s*!important/);
    expect(progressionCss).not.toMatch(
      /min-(?:height|width)\s*:\s*(?:3[0-9]|[0-3]?\d)px\s*!important/,
    );
    expect(progressionCss).toMatch(/min-height:\s*36px;/);
  });
});
