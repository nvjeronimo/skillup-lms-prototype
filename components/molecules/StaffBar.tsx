"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Eye, Loader2, X } from "lucide-react";
import { Icon } from "@/lib/icons";
import { Badge } from "@/components/atoms/Badge";
import { Button } from "@/components/atoms/Button";
import { SelectField } from "@/components/atoms/SelectField";
import { useLmsStore } from "@/lib/store";
import { useBreakpoint } from "@/lib/useBreakpoint";
import { useDialog } from "@/lib/useDialog";
import { useExitTransition } from "@/lib/useExitTransition";
import { useSheetDrag } from "@/lib/useSheetDrag";
import { MOTION_MS } from "@/lib/motion/tokens";
import { inertProps } from "@/lib/inert";
import { useEdxScope } from "@/lib/edx-scope";
import { PERSONAS } from "@/lib/personas";
import { cn } from "@/lib/utils";
import styles from "./StaffBar.module.css";

/**
 * DS `LMS / MasqueradeWidget` (SKO DS, LMS · Shared components; was "LMS / Staff Bar"): the
 * Open edX masquerade bar (frontend-base MasqueradeBar + MasqueradeWidget, "View this course as")
 * plus View in Studio, under the top bar of the platform pages and of the player.
 * Only users with staff access on the course see it; in the prototype the "Staff access"
 * switch in the demo menu stands in for that role.
 *
 * v2 (Nelson, 12 Dec 2026), three changes:
 * - Staff view: a 64 bar in Color=Brand (bg/primary, a bg/inverse stripe; no tag since 14 Dec 2026, as the bar also shows to beta testers and forum roles), one row:
 *   View as, then "View unit in Studio" in the player or "View course in Studio" elsewhere (Open edX default).
 * - Masquerading (a specific learner or Audit): the bar turns warning-soft and says who you are
 *   viewing as, with one "Stop viewing as" button (14 Dec 2026: Change and "Back to staff view" led to
 *   the same picker, so one button stays, as Open edX has one "View this course as" control; it is
 *   named for the exit it performs, the one-click way out of someone else's view). It goes
 *   back to the picker on Staff, focus on View as, so a new choice is one step. The choice holds across pages
 *   for the session, as in Open edX (store `staffView`, not persisted).
 * - Phone: one line that opens a bottom sheet with the same controls.
 *
 * Specific learner (14 Dec 2026): a username or email is checked on View or Enter, never on blur,
 * as in Open edX. A panel under the field (after the course search popup, ICP 9393:167574; inline
 * in the phone sheet) shows "Searching…", then enters the learner's view or says, in the
 * platform's own sentence, that nobody with that username or email is enrolled. Beyond Open edX
 * only (`?scope=full`), the field is a combobox that suggests enrolled learners while typing
 * (arrows, Enter, Esc): Open edX has no such lookup, it is there for analysis. The sample-learners
 * note on an empty field is Beyond Open edX only too (Nelson, 15 Dec: not shown to devs). Learners are
 * fictional (ROSTER). "Learner", not "student", as everywhere else in SkillUp (Nelson, 14 Dec);
 * Open edX's own option says "Specific Student...".
 */
type ViewAs = "staff" | "specific" | "audit";

/**
 * The course's enrolled learners, all fictional: the demo learner and the seven synthetic personas
 * (lib/personas), with a username and an @example.com address each. Open edX checks the typed
 * username or email against the course's enrollments on submit (lms courseware/masquerade.py).
 */
interface RosterLearner {
  name: string;
  username: string;
  email: string;
  track: "Verified" | "Audit";
}
const ROSTER: RosterLearner[] = [
  { name: "Demo Learner", username: "demo.learner", email: "demo.learner@example.com", track: "Verified" },
  ...PERSONAS.map((p, i): RosterLearner => {
    const username = p.name.toLowerCase().normalize("NFD").replace(/[^a-z ]/g, "").replace(/ +/g, ".");
    return { name: p.name, username, email: `${username}@example.com`, track: i % 3 === 1 ? "Audit" : "Verified" };
  }),
];
const findLearner = (value: string) => {
  const v = value.trim().toLowerCase();
  return ROSTER.find((l) => l.username === v || l.email === v);
};
/** Beyond Open edX: suggestions while typing (2+ characters), at most 5. */
const suggestLearners = (value: string) => {
  const v = value.trim().toLowerCase();
  if (v.length < 2) return [];
  return ROSTER.filter((l) => l.name.toLowerCase().includes(v) || l.username.includes(v) || l.email.includes(v)).slice(0, 5);
};
/**
 * Prototype only, not in the design: with the field empty, what to type to see each outcome (as
 * the course search lists its sample searches). In the product an empty field shows nothing.
 */
const SAMPLE_LOOKUPS = [
  { value: "demo.learner", gives: "Enrolled · username" },
  { value: "maya.ferreira@example.com", gives: "Enrolled · email" },
  { value: "jane.doe", gives: "Not enrolled" },
];
/** How long the prototype's lookup takes, so "Searching…" is seen (Open edX: "Submitting"). */
const LOOKUP_MS = 700;

export function StaffBar({ context = "platform", className }: { context?: "platform" | "player"; className?: string }) {
  const staffAccess = useLmsStore((s) => s.staffAccess);
  const staffView = useLmsStore((s) => s.staffView);
  const setStaffView = useLmsStore((s) => s.setStaffView);
  const showToast = useLmsStore((s) => s.showToast);
  const isPhone = useBreakpoint() === "mobile";
  const edxOnly = useEdxScope();
  const [draft, setDraft] = React.useState("");
  // The lookup under the username field: idle, searching (after View), not found, or (beyond Open
  // edX only) the sample-learners note on an empty field and the suggestions while typing.
  const [lookup, setLookup] = React.useState<"idle" | "samples" | "searching" | "notFound" | "suggest">("idle");
  const [missed, setMissed] = React.useState("");
  // Phone: a "not found" stays in its slot while the field is edited again, dimmed, until the next
  // View, so the sheet does not close and reopen the space (Nelson, 15 Dec).
  const [stale, setStale] = React.useState(false);
  const [active, setActive] = React.useState(-1);
  const lookupTimer = React.useRef<number | undefined>(undefined);
  React.useEffect(() => () => window.clearTimeout(lookupTimer.current), []);
  const listId = React.useId();
  const [announce, setAnnounce] = React.useState("");
  const [sheetOpen, setSheetOpen] = React.useState(false);
  // Where focus goes after a change of view: the control that was used is unmounted when the bar
  // swaps between its quiet and masquerade layouts, so focus would otherwise drop to <body>.
  const rootRef = React.useRef<HTMLDivElement>(null);
  const focusNext = React.useRef<"back" | "user" | "select" | "row" | null>(null);
  React.useEffect(() => {
    const target = focusNext.current;
    if (!target) return;
    focusNext.current = null;
    if (target === "row") {
      // The sheet closed from inside (View or Back): put focus back on the row that opened it.
      const id = window.setTimeout(() => rootRef.current?.querySelector<HTMLElement>('[data-staff-focus="row"]')?.focus(), 0);
      return () => window.clearTimeout(id);
    }
    const scope = document.querySelector<HTMLElement>("[data-staff-sheet]") ?? rootRef.current;
    scope?.querySelector<HTMLElement>(`[data-staff-focus="${target}"]`)?.focus();
  }, [staffView, sheetOpen]);

  if (!staffAccess) return null;

  const masquerading = staffView.as === "audit" || (staffView.as === "specific" && Boolean(staffView.user));
  const entering = staffView.as === "specific" && !staffView.user;
  // Open edX default (Nelson, 15 Dec 2026; label to confirm with Navdeep): in the player the link opens
  // the current unit in Studio (/container/{unitId}), elsewhere the course outline (/course/{courseId}).
  // Same tab, under the staff member's own login, whoever they are viewing as.
  // No external-link icon: Studio opens in this tab, as on SkillUp today (Kirti, 16 Dec 2026), and the
  // icon means a new tab (Navdeep, 16 Dec 2026).
  const studioLabel = context === "player" ? "View unit in Studio" : "View course in Studio";
  const who = staffView.as === "audit" ? "an audit learner" : staffView.user;

  const suggestions = !edxOnly && lookup === "suggest" ? suggestLearners(draft) : [];
  const closeLookup = () => {
    window.clearTimeout(lookupTimer.current);
    setLookup("idle");
    setStale(false);
    setActive(-1);
  };

  const choose = (next: ViewAs) => {
    closeLookup();
    setDraft("");
    setStaffView({ as: next });
    focusNext.current = next === "audit" ? "back" : next === "specific" ? "user" : isPhone ? null : "select";
    if (next === "audit") setAnnounce("Viewing this course as an audit learner");
    if (next === "staff") setAnnounce("Back to the staff view");
  };
  const enterAs = (learner: RosterLearner) => {
    closeLookup();
    setDraft("");
    setStaffView({ as: "specific", user: learner.username });
    setAnnounce(`Viewing this course as ${learner.username}`);
    focusNext.current = isPhone ? "row" : "back";
    setSheetOpen(false);
  };
  // Open edX: View submits; the server finds the learner (then the course reloads as them) or
  // answers that nobody with that username or email is enrolled.
  const submitUser = (typed?: string) => {
    const value = (typed ?? draft).trim();
    if (!value) return;
    if (typed !== undefined) setDraft(typed);
    if (typed === undefined && active >= 0 && suggestions[active]) {
      enterAs(suggestions[active]);
      return;
    }
    window.clearTimeout(lookupTimer.current);
    setStale(false);
    setLookup("searching");
    setActive(-1);
    setAnnounce("Searching…");
    lookupTimer.current = window.setTimeout(() => {
      const learner = findLearner(value);
      if (learner) {
        enterAs(learner);
      } else {
        setMissed(value);
        setLookup("notFound");
        setAnnounce(`There is no user with the username or email address "${value}" enrolled in this course.`);
      }
    }, LOOKUP_MS);
  };
  const openStudio = () => showToast("Studio opens in this tab (not in the prototype)");

  const viewAsSelect = (id: string, label: string) => (
    <SelectField
      id={id}
      aria-label={label}
      data-staff-focus="select"
      value={staffView.as}
      onChange={(e) => choose(e.target.value as ViewAs)}
      wrapperClassName={styles.control}
      className={cn("sk-text-body-medium-regular", styles.field, styles.select)}
    >
      <option value="staff">Staff</option>
      <option value="specific">Specific learner…</option>
      <option value="audit">Audit</option>
    </SelectField>
  );

  const lookupOpen = (lookup === "samples" && !draft.trim()) || lookup === "searching" || lookup === "notFound" || suggestions.length > 0 || (lookup === "suggest" && draft.trim().length >= 2);
  // The panel under the field: a local composition after the course search popup (ICP
  // 9393:167574). On the phone it sits inline in the sheet, not floating.
  const lookupPanel = lookupOpen ? (
    <div className={cn(styles.lookup, isPhone ? styles.lookupInline : styles.lookupPopup, stale && styles.lookupStale)}>
      {lookup === "samples" ? (
        <div data-prototype-note className={styles.samplesNote}>
          <p className={cn("sk-text-label-small-medium", styles.eyebrow)}>Prototype note · sample learners</p>
          <p className={cn("sk-text-body-small-regular", styles.lookupHint)}>
            Open edX checks what you type against this course&apos;s enrollments. Type one of these and press View, or
            select it:
          </p>
          <ul className={styles.options}>
            {SAMPLE_LOOKUPS.map((sample) => (
              <li key={sample.value}>
                <button
                  type="button"
                  className={styles.sample}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => submitUser(sample.value)}
                >
                  <span className="sk-text-body-medium-semibold">{sample.value}</span>
                  <span className={cn("sk-text-body-small-regular", styles.lookupHint)}>{sample.gives}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : lookup === "searching" ? (
        <p className={cn("sk-text-body-medium-medium", styles.lookupStatus)}>
          <Icon icon={Loader2} size={20} className={cn("sk-spin", styles.spinner)} aria-hidden="true" />
          Searching…
        </p>
      ) : lookup === "notFound" ? (
        <div className={styles.lookupEmpty}>
          <p className="sk-text-body-medium-semibold">
            There is no user with the username or email address &ldquo;{missed}&rdquo; enrolled in this course.
          </p>
          <p className={cn("sk-text-body-small-regular", styles.lookupHint)}>Check the spelling, or use their email address.</p>
        </div>
      ) : suggestions.length ? (
        <>
          <ul id={listId} role="listbox" aria-label="Enrolled learners" className={styles.options}>
            {suggestions.map((l, i) => (
              <li
                key={l.username}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                className={cn(styles.option, i === active && styles.optionActive)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => enterAs(l)}
                onMouseEnter={() => setActive(i)}
              >
                <span className={styles.optionText}>
                  <span className="sk-text-body-medium-semibold">{l.name}</span>
                  <span className={cn("sk-text-body-small-regular", styles.lookupHint)}>
                    {l.username} · {l.email}
                  </span>
                </span>
                <Badge color={l.track === "Audit" ? "gray" : "brand"} size="sm">
                  {l.track}
                </Badge>
              </li>
            ))}
          </ul>
          <p data-prototype-note className={cn("sk-text-body-small-regular", styles.lookupHint)}>
            Beyond Open edX: Open edX has no learner search here; the suggestions need an enrolled-learner lookup.
          </p>
        </>
      ) : (
        <p className={cn("sk-text-body-medium-regular", styles.lookupStatus)}>
          No enrolled learner matches &ldquo;{draft.trim()}&rdquo;. Press View to check the exact username or email.
        </p>
      )}
    </div>
  ) : null;

  const userForm = (
    <form
      className={styles.userForm}
      onSubmit={(e) => {
        e.preventDefault();
        submitUser();
      }}
      onBlur={(e) => {
        // Leaving the field and its panel closes the suggestions; a result (not found) stays.
        if ((lookup === "suggest" || lookup === "samples") && !e.currentTarget.contains(e.relatedTarget as Node | null)) closeLookup();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && lookup !== "idle") {
          e.stopPropagation();
          closeLookup();
        }
      }}
    >
      <span className={styles.userField}>
        <input
          type="text"
          aria-label="Username or email"
          data-staff-focus="user"
          autoComplete="off"
          spellCheck={false}
          value={draft}
          placeholder="Username or email"
          onFocus={() => {
            if (!edxOnly && !draft.trim() && lookup === "idle") setLookup("samples");
          }}
          {...(edxOnly
            ? {}
            : {
                role: "combobox",
                "aria-autocomplete": "list" as const,
                "aria-expanded": suggestions.length > 0,
                "aria-controls": listId,
                "aria-activedescendant": active >= 0 ? `${listId}-${active}` : undefined,
              })}
          onChange={(e) => {
            setDraft(e.target.value);
            window.clearTimeout(lookupTimer.current);
            setActive(-1);
            if (isPhone && edxOnly && lookup === "notFound") {
              setStale(true);
              return;
            }
            setLookup(edxOnly ? "idle" : !e.target.value.trim() ? "samples" : "suggest");
          }}
          onKeyDown={(e) => {
            if (!suggestions.length) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const step = e.key === "ArrowDown" ? 1 : -1;
              // -1 is the field itself: the arrows cycle field → options → field.
              setActive((i) => {
                const next = i + step;
                if (next < -1) return suggestions.length - 1;
                return next >= suggestions.length ? -1 : next;
              });
            }
          }}
          aria-invalid={lookup === "notFound" || undefined}
          aria-busy={lookup === "searching" || undefined}
          className={cn("sk-text-body-medium-regular", styles.field, styles.input)}
        />
        {isPhone ? null : lookupPanel}
      </span>
      <Button type="submit" hierarchy="primary" size="sm" disabled={lookup === "searching"} className={styles.viewBtn}>
        View
      </Button>
    </form>
  );

  const live = (
    <span role="status" aria-live="polite" className="sk-sr-only">
      {announce}
    </span>
  );

  if (isPhone) {
    return (
      <div ref={rootRef} className={cn(styles.wrap, className)}>
        {live}
        <button
          type="button"
          data-staff-focus="row"
          onClick={() => setSheetOpen(true)}
          aria-haspopup="dialog"
          className={cn(styles.bar, styles.phoneRow, masquerading ? styles.masq : styles.quiet)}
        >
          {masquerading ? <Icon icon={Eye} size={18} className={styles.masqIcon} /> : null}
          <span className={cn("sk-text-body-medium-medium", styles.phoneText)}>
            {/* DS (Nelson, 14 Dec 2026): the chosen view is underlined, the lead-in is not. */}
            {masquerading ? (
              staffView.as === "audit" ? (
                <>
                  As an <span className={styles.phoneValue}>audit learner</span>
                </>
              ) : (
                <>
                  As <span className={styles.phoneValue}>{who}</span>
                </>
              )
            ) : entering ? (
              "View as: Specific learner…"
            ) : (
              <>
                View as: <span className={styles.phoneValue}>Staff</span>
              </>
            )}
          </span>
          <Icon icon={ChevronDown} size={18} />
        </button>
        <StaffSheet open={sheetOpen} onClose={() => setSheetOpen(false)}>
          {masquerading ? (
            <>
              <p className={cn("sk-text-body-medium-regular", styles.sheetMasq)}>
                <Icon icon={Eye} size={18} className={styles.masqIcon} />
                <span>
                  Viewing as <strong className="sk-text-body-medium-semibold">{who}</strong>
                  {staffView.as === "audit" ? " · graded content is locked" : " · progress and grades are theirs"}
                </span>
              </p>
              <Button
                variant="neutral"
                size="md"
                data-staff-focus="back"
                onClick={() => {
                  choose("staff");
                  focusNext.current = "select";
                }}
              >
                Stop viewing as
              </Button>
            </>
          ) : (
            <>
              <label className={styles.sheetField}>
                <span className={cn("sk-text-body-medium-medium", styles.sheetLabel)}>View as</span>
                {viewAsSelect("staff-view-as-sheet", "View as")}
              </label>
              {entering ? userForm : null}
              {entering ? (
                // A slot of fixed minimum height under the field: the hint, then Searching… and the
                // result take the same space, so the sheet (anchored to the bottom) never resizes and
                // the field and View stay put.
                <div className={styles.lookupSlot}>
                  {lookupPanel ?? (
                    <p className={cn("sk-text-body-small-regular", styles.lookupHint, styles.slotHint)}>
                      Enter their username or email, then select View.
                    </p>
                  )}
                </div>
              ) : null}
            </>
          )}
          <Button tone="brand" hierarchy="link-subtle" size="md" onClick={openStudio} className={styles.sheetLink}>
            {studioLabel}
          </Button>
        </StaffSheet>
      </div>
    );
  }

  return (
    <div ref={rootRef} className={cn(styles.wrap, lookupOpen && styles.wrapRaised, className)}>
      {live}
      <div role="region" aria-label="Staff tools" className={cn(styles.bar, styles.desk, masquerading ? styles.masq : styles.quiet)}>
        {masquerading ? (
          <>
            <span className={styles.masqLine}>
              <Icon icon={Eye} size={18} className={styles.masqIcon} />
              <span className={cn("sk-text-body-medium-regular", styles.masqText)}>
                Viewing as <strong className="sk-text-body-medium-semibold">{who}</strong>
                {staffView.as === "audit" ? " · graded content is locked" : " · progress and grades are theirs"}
              </span>
            </span>
            {/* One button, the exit: back to Staff, focus on View as (choose sets it) for a new choice. */}
            {/* DS (Nelson, 14 Dec 2026): Brand Secondary on the bar; the sheet keeps Neutral, full width. */}
            <Button tone="brand" hierarchy="secondary" size="sm" data-staff-focus="back" onClick={() => choose("staff")}>
              Stop viewing as
            </Button>
          </>
        ) : (
          <>
            {/* DS groups (Nelson, 12 + 14 Dec 2026): View as + select 6 apart; the username field 8
                after them; 20 between that group and Studio. No "View course in:" label (14 Dec 2026): the button already says where it opens.
                Studio is a Link Button (Brand, Secondary = link-subtle) since 14 Dec 2026. */}
            <span className={styles.viewGroup}>
              <span className={styles.viewAs}>
                <span className={cn("sk-text-body-medium-regular", styles.label)}>View as</span>
                {viewAsSelect("staff-view-as", "View as")}
              </span>
              {entering ? userForm : null}
            </span>
            <span className={styles.studio}>
              <Button tone="brand" hierarchy="link-subtle" size="md" onClick={openStudio} className={styles.onBrandLink}>
                {studioLabel}
              </Button>
            </span>
          </>
        )}
      </div>
    </div>
  );
}

/** Phone: the staff controls in a bottom sheet (drag down, Esc or the backdrop close it). */
function StaffSheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const titleId = React.useId();
  const dialogRef = useDialog<HTMLDivElement>(open, onClose, { initialFocusRef: closeRef });
  const { mounted, state, onAnimationEnd } = useExitTransition(open, MOTION_MS.short4);
  const panelRef = React.useRef<HTMLElement>(null);
  const backdropRef = React.useRef<HTMLDivElement>(null);
  const drag = useSheetDrag({ panelRef, backdropRef, axis: "y", dir: 1, onDismiss: onClose, enabled: open });
  if (!mounted) return null;
  const closed = state === "closed";
  // Portalled to the body: the bar's own stacking context (z 20) would keep the sheet under the
  // top bar and the phone tab bar.
  return createPortal(
    <div
      ref={dialogRef}
      data-state={state}
      aria-hidden={closed || undefined}
      {...inertProps(closed)}
      className={cn(styles.sheetRoot, closed && styles.sheetClosed)}
    >
      <div ref={backdropRef} className={`sk-backdrop sk-animate-fade ${styles.sheetBackdrop}`} onClick={onClose} aria-hidden />
      <section
        ref={panelRef}
        role="dialog"
        data-staff-sheet
        aria-modal="true"
        aria-labelledby={titleId}
        onPointerDown={drag.onPointerDown}
        onAnimationEnd={onAnimationEnd}
        className={`sk-animate-sheet ${styles.sheet}`}
      >
        <header className={styles.sheetHead}>
          <h2 id={titleId} className={`sk-text-title-medium-semibold ${styles.sheetTitle}`}>
            Staff tools
          </h2>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close staff tools" className={styles.sheetClose}>
            <Icon icon={X} size={20} />
          </button>
        </header>
        <div className={styles.sheetBody}>{children}</div>
      </section>
    </div>,
    document.body,
  );
}
