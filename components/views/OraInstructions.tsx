import * as React from "react";
import Link, { useParams } from "@/lib/router";
import type { OraInstructionSection } from "@/lib/content";
import styles from "./OraInstructions.module.css";

/**
 * The ORA's instructions: the Text (HTML) component SkillUp puts above the ORA in the same unit
 * (Nelson, 18 Dec 2026). Three ways to show it, to compare in the prototype (Demo controls →
 * ORA instructions, store `oraInstructions`):
 * - "inline": all open, as SkillUp shows it today.
 * - "accordion": the same sections as native <details>, Overview open. Plain HTML, so an author
 *   could write it in Studio's HTML editor if SkillUp's editor keeps the tags (to test).
 * - "tab": the sections move to an Instructions tab (OraInstructionsTab); the Project tab keeps
 *   one line that links to it. Needs development in the learning app.
 */
export function OraInstructions({
  sections,
  mode,
}: {
  sections: OraInstructionSection[];
  mode: "inline" | "accordion" | "tab-page";
}) {
  if (mode === "accordion") {
    return (
      <section className={styles.accordion} aria-label="Instructions">
        {sections.map((s, i) => (
          <details key={s.id} className={styles.item} open={i === 0}>
            <summary className={`sk-text-body-large-semibold ${styles.summary}`}>
              <span className={styles.summaryText}>{s.title}</span>
            </summary>
            <div className={styles.panel}>
              <SectionBody section={s} />
            </div>
          </details>
        ))}
      </section>
    );
  }
  return (
    <section className={mode === "tab-page" ? styles.page : styles.inline} aria-label="Instructions">
      {sections.map((s) => (
        <div key={s.id} className={styles.block}>
          <h2 className={`sk-text-title-medium-semibold ${styles.heading}`}>{s.title}</h2>
          <SectionBody section={s} />
        </div>
      ))}
    </section>
  );
}

function SectionBody({ section }: { section: OraInstructionSection }) {
  return (
    <>
      {section.body.map((p) => (
        <p key={p} className={`sk-text-body-large-regular ${styles.text}`}>
          {p}
        </p>
      ))}
      {section.steps ? (
        <ol className={`sk-text-body-large-regular ${styles.steps}`}>
          {section.steps.map((st) => (
            <li key={st}>{st}</li>
          ))}
        </ol>
      ) : null}
      {section.bullets ? (
        <ul className={`sk-text-body-large-regular ${styles.bullets}`}>
          {section.bullets.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      ) : null}
      {section.groups?.map((g) => (
        <div key={g.title} className={styles.group}>
          <h3 className={`sk-text-body-large-semibold ${styles.heading}`}>{g.title}</h3>
          <ul className={`sk-text-body-large-regular ${styles.bullets}`}>
            {g.items.map((it) => (
              <li key={it}>{it}</li>
            ))}
          </ul>
        </div>
      ))}
      {section.after?.map((p) => (
        <p key={p} className={`sk-text-body-large-regular ${styles.text}`}>
          {p}
        </p>
      ))}
    </>
  );
}

/** Tab option: the line the Project tab keeps, pointing to the Instructions tab. */
export function OraInstructionsLink() {
  const { courseSlug, topicId } = useParams<{ courseSlug: string; topicId: string }>();
  return (
    <p className={`sk-text-body-medium-regular ${styles.hint}`}>
      Before you start, read the{" "}
      <Link href={`/course/${courseSlug}/topic/${topicId}/instructions`} className={styles.link}>
        instructions
      </Link>
      .
    </p>
  );
}
