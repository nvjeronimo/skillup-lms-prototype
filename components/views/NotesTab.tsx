import { useRouter } from "@/lib/router";
import { Info } from "lucide-react";
import { Icon } from "@/lib/icons";
import { NoteItem } from "@/components/molecules/NoteItem";
import { useLmsStore } from "@/lib/store";
import { tsToSeconds } from "@/lib/utils";
import { staggerStyle } from "@/lib/motion/stagger";
import styles from "./NotesTab.module.css";

export function NotesTab({ topicId, courseSlug }: { topicId: string; courseSlug: string }) {
  const router = useRouter();
  const notes = useLmsStore((s) => s.notes).filter((n) => n.topicId === topicId);
  const seekVideoTo = useLmsStore((s) => s.seekVideoTo);
  const setCurrentTab = useLmsStore((s) => s.setCurrentTab);
  const openNoteEditor = useLmsStore((s) => s.openNoteEditor);
  const deleteNote = useLmsStore((s) => s.deleteNote);

  function goToLine(ts: string, lineId: string) {
    seekVideoTo(tsToSeconds(ts), lineId);
    setCurrentTab("transcript");
    router.push(`/course/${courseSlug}/topic/${topicId}`);
  }

  // ICP Notes empty (10 Dec 2026): no cards and no count; only the hint.
  if (notes.length === 0) {
    return (
      <div className={styles.root}>
        <div className={styles.spacer} />
        <NotesHint />
      </div>
    );
  }

  return (
    <div className={styles.root}>
      {/* ICP Notes (10 Dec 2026): the list, then the hint; no search field and no tag filter.
          The notes rise one after the other. */}
      <div className={`sk-scroll ${styles.list}`}>
        {notes.map((note, i) => (
          <div
            key={note.id}
            className="sk-animate-rise sk-rise-nudge sk-enter-only"
            style={staggerStyle(i, notes.length)}
          >
            <NoteItem
              ts={note.ts}
              anchorQuote={note.anchorQuote}
              text={note.text}
              tags={note.tags}
              editedLabel="Edited recently"
              onClick={() => goToLine(note.ts, note.transcriptLineId)}
              onEdit={() => openNoteEditor({ noteId: note.id })}
              onDelete={() => {
                if (window.confirm("Delete this note?")) deleteNote(note.id);
              }}
            />
          </div>
        ))}
      </div>

      <NotesHint />
    </div>
  );
}

/** ICP "Add note hint": how notes are created, under the list (or alone when there are none). */
function NotesHint() {
  return (
    <div className={styles.hint}>
      <Icon icon={Info} size={16} className={styles.hintIcon} />
      <p className={`sk-text-body-medium-regular ${styles.hintText}`}>
        Create notes from the Transcript tab — select a line, then click{" "}
        <span className="sk-text-body-medium-semibold">Add Note</span>.
      </p>
    </div>
  );
}
