"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ExternalLink, Eye, X } from "lucide-react";
import { Icon } from "@/lib/icons";
import { Button } from "@/components/atoms/Button";
import { InlineAlert } from "@/components/atoms/InlineAlert";
import { SelectField } from "@/components/atoms/SelectField";
import { useLmsStore } from "@/lib/store";
import { useBreakpoint } from "@/lib/useBreakpoint";
import { useDialog } from "@/lib/useDialog";
import { useExitTransition } from "@/lib/useExitTransition";
import { useSheetDrag } from "@/lib/useSheetDrag";
import { MOTION_MS } from "@/lib/motion/tokens";
import { inertProps } from "@/lib/inert";
import { cn } from "@/lib/utils";
import styles from "./StaffBar.module.css";

/**
 * DS `LMS / Staff Bar` (SKO DS, LMS · Shared components): the Open edX staff bar
 * (masquerade + View in Studio), under the top bar of the platform pages and of the player.
 * Only users with staff access on the course see it; in the prototype the "Staff access"
 * switch in the demo menu stands in for that role.
 *
 * v2 (Nelson, 12 Dec 2026), three changes:
 * - Staff view: a quiet 48 bar (bg/subtle, a bg/inverse stripe and a Staff tag), one row:
 *   View as, then "Open unit in Studio" in the player or "Open course in Studio" elsewhere.
 * - Masquerading (a specific learner or Audit): the bar turns warning-soft and says who you are
 *   viewing as, with Change (back to the picker) and a one-click "Back to staff view". The choice holds across pages
 *   for the session, as in Open edX (store `staffView`, not persisted).
 * - Phone: one line that opens a bottom sheet with the same controls.
 *
 * A username or email is checked on View or Enter, never on blur. One not enrolled shows the
 * Warning inline alert with the platform's own sentence. The prototype knows one enrolled
 * demo learner (fictional).
 */
type ViewAs = "staff" | "specific" | "audit";

const DEMO_ENROLLED = ["demo.learner", "demo.learner@example.com"];

export function StaffBar({ context = "platform", className }: { context?: "platform" | "player"; className?: string }) {
  const staffAccess = useLmsStore((s) => s.staffAccess);
  const staffView = useLmsStore((s) => s.staffView);
  const setStaffView = useLmsStore((s) => s.setStaffView);
  const showToast = useLmsStore((s) => s.showToast);
  const isPhone = useBreakpoint() === "mobile";
  const [draft, setDraft] = React.useState("");
  const [unknownUser, setUnknownUser] = React.useState<string | null>(null);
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
  const studioLabel = context === "player" ? "Open unit in Studio" : "Open course in Studio";
  const who = staffView.as === "audit" ? "an audit learner" : staffView.user;

  const choose = (next: ViewAs) => {
    setUnknownUser(null);
    setDraft("");
    setStaffView({ as: next });
    focusNext.current = next === "audit" ? "back" : next === "specific" ? "user" : isPhone ? null : "select";
    if (next === "audit") setAnnounce("Viewing this course as an audit learner");
    if (next === "staff") setAnnounce("Back to the staff view");
  };
  const submitUser = () => {
    const value = draft.trim();
    if (!value) return;
    if (DEMO_ENROLLED.includes(value.toLowerCase())) {
      setUnknownUser(null);
      setStaffView({ as: "specific", user: value });
      setAnnounce(`Viewing this course as ${value}`);
      focusNext.current = isPhone ? "row" : "back";
      setSheetOpen(false);
    } else {
      setUnknownUser(value);
    }
  };
  const openStudio = () => showToast("Studio opens in a new tab (not in the prototype)");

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
      <option value="specific">Specific student…</option>
      <option value="audit">Audit</option>
    </SelectField>
  );

  const userForm = (
    <form
      className={styles.userForm}
      onSubmit={(e) => {
        e.preventDefault();
        submitUser();
      }}
    >
      <input
        type="text"
        aria-label="Username or email"
        data-staff-focus="user"
        autoComplete="off"
        spellCheck={false}
        value={draft}
        placeholder="Username or email"
        onChange={(e) => {
          setDraft(e.target.value);
          setUnknownUser(null);
        }}
        aria-invalid={unknownUser ? true : undefined}
        className={cn("sk-text-body-medium-regular", styles.field, styles.input)}
      />
      <Button type="submit" hierarchy="primary" size="sm">
        View
      </Button>
    </form>
  );

  const alert = unknownUser ? (
    <InlineAlert
      tone="warning"
      title={`There is no user with the username or email address "${unknownUser}" enrolled in this course.`}
    />
  ) : null;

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
          {masquerading ? (
            <Icon icon={Eye} size={18} className={styles.masqIcon} />
          ) : (
            <span className={cn("sk-text-label-small-semibold", styles.tag)}>Staff</span>
          )}
          <span className={cn("sk-text-body-medium-medium", styles.phoneText)}>
            {masquerading ? `As ${who}` : entering ? "View as: Specific student…" : "View as: Staff"}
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
                  focusNext.current = "row";
                  setSheetOpen(false);
                }}
              >
                Back to staff view
              </Button>
              <Button variant="neutral" size="md" onClick={() => choose("specific")}>
                Change
              </Button>
            </>
          ) : (
            <>
              <label className={styles.sheetField}>
                <span className={cn("sk-text-body-medium-medium", styles.sheetLabel)}>View as</span>
                {viewAsSelect("staff-view-as-sheet", "View as")}
              </label>
              {entering ? userForm : null}
              {alert}
            </>
          )}
          <Button tone="brand" hierarchy="secondary" size="md" rightIcon={ExternalLink} onClick={openStudio}>
            {studioLabel}
          </Button>
        </StaffSheet>
      </div>
    );
  }

  return (
    <div ref={rootRef} className={cn(styles.wrap, className)}>
      {live}
      <div role="region" aria-label="Staff tools" className={cn(styles.bar, masquerading ? styles.masq : styles.quiet)}>
        {masquerading ? (
          <>
            <Icon icon={Eye} size={18} className={styles.masqIcon} />
            <span className={cn("sk-text-body-medium-regular", styles.masqText)}>
              Viewing as <strong className="sk-text-body-medium-semibold">{who}</strong>
              {staffView.as === "audit" ? " · graded content is locked" : " · progress and grades are theirs"}
            </span>
            <span className={styles.spacer} />
            {/* Change goes back to the picker (Specific student…, empty field); the select
                could not offer "another student" while showing the current one. */}
            <Button hierarchy="tertiary" size="sm" onClick={() => choose("specific")}>
              Change
            </Button>
            <Button variant="neutral" size="sm" data-staff-focus="back" onClick={() => choose("staff")}>
              Back to staff view
            </Button>
          </>
        ) : (
          <>
            {/* DS groups (Nelson, 12 Dec 2026): Tag + View as + select 6 apart; the username field
                8 after them; "View course in:" labels the Studio button while a student is picked. */}
            <span className={styles.viewAs}>
              <span className={cn("sk-text-label-small-semibold", styles.tag)}>Staff</span>
              <span className={cn("sk-text-body-medium-regular", styles.label)}>View as</span>
              {viewAsSelect("staff-view-as", "View as")}
            </span>
            {entering ? userForm : null}
            <span className={styles.studio}>
              {entering ? (
                <span className={cn("sk-text-body-medium-regular", styles.studioLabel)}>View course in:</span>
              ) : null}
              <Button tone="brand" hierarchy="secondary" size="sm" rightIcon={ExternalLink} onClick={openStudio}>
                {studioLabel}
              </Button>
            </span>
          </>
        )}
      </div>
      {alert ? <div className={styles.alert}>{alert}</div> : null}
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
