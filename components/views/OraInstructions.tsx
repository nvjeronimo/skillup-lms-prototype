import * as React from "react";
import type { OraInstructionSection } from "@/lib/content";
import styles from "./OraInstructions.module.css";

/**
 * The ORA's reading material and instructions. SkillUp puts them in their own unit, right before
 * the ORA unit, and the ORA unit holds only the ORA (Kirti, with Rashid and Simran, 21 Dec 2026).
 * ReadingView renders this for a Reading topic with `oraInstructionsFor`. All sections open, as a
 * Text component shows them.
 */
export function OraInstructions({ sections }: { sections: OraInstructionSection[] }) {
  return (
    <section className={styles.inline} aria-label="Instructions">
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
