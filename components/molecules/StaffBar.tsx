"use client";

import * as React from "react";
import { Button } from "@/components/atoms/Button";
import { InlineAlert } from "@/components/atoms/InlineAlert";
import { SelectField } from "@/components/atoms/SelectField";
import { useLmsStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import styles from "./StaffBar.module.css";

/**
 * DS `LMS / Staff Bar` (SKO DS, LMS · Shared components): the Open edX staff bar
 * (masquerade + View in Studio), under the top bar of the platform pages and of the player.
 * Only users with staff access on the course see it; in the prototype the "Staff access"
 * switch in the demo menu stands in for that role.
 *
 * View as: Staff, Specific Student… (adds Username or email) and Audit, the options Open edX
 * sends. A username or email that is not enrolled shows the Warning inline alert under the bar,
 * with the platform's own sentence. The prototype knows one enrolled demo learner.
 */
type ViewAs = "staff" | "specific" | "audit";

/** The only learner the prototype treats as enrolled (fictional). */
const DEMO_ENROLLED = ["demo.learner", "demo.learner@example.com"];

export function StaffBar({ className }: { className?: string }) {
  const staffAccess = useLmsStore((s) => s.staffAccess);
  const showToast = useLmsStore((s) => s.showToast);
  const [view, setView] = React.useState<ViewAs>("staff");
  const [user, setUser] = React.useState("");
  const [unknownUser, setUnknownUser] = React.useState<string | null>(null);
  const viewId = React.useId();
  const userId = React.useId();

  if (!staffAccess) return null;

  const submitUser = () => {
    const value = user.trim();
    if (!value) return;
    if (DEMO_ENROLLED.includes(value.toLowerCase())) {
      setUnknownUser(null);
      showToast(`Viewing this course as ${value}`);
    } else {
      setUnknownUser(value);
    }
  };

  return (
    <div className={cn(styles.wrap, className)}>
      <div role="region" aria-label="Staff tools" className={styles.bar}>
        <div className={styles.viewAs}>
          <div className={styles.group}>
            <label htmlFor={viewId} className={cn("sk-text-body-medium-regular", styles.label)}>
              View this course as:
            </label>
            <SelectField
              id={viewId}
              value={view}
              onChange={(e) => {
                const next = e.target.value as ViewAs;
                setView(next);
                setUnknownUser(null);
                if (next !== "specific") setUser("");
              }}
              wrapperClassName={styles.control}
              className={cn("sk-text-body-medium-regular", styles.field, styles.select)}
            >
              <option value="staff">Staff</option>
              <option value="specific">Specific Student…</option>
              <option value="audit">Audit</option>
            </SelectField>
          </div>
          {view === "specific" ? (
            <form
              className={styles.group}
              onSubmit={(e) => {
                e.preventDefault();
                submitUser();
              }}
            >
              <label htmlFor={userId} className={cn("sk-text-body-medium-regular", styles.label)}>
                Username or email:
              </label>
              <input
                id={userId}
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={user}
                placeholder="Username or email"
                onChange={(e) => setUser(e.target.value)}
                onBlur={submitUser}
                aria-invalid={unknownUser ? true : undefined}
                className={cn("sk-text-body-medium-regular", styles.field, styles.input, styles.control)}
              />
            </form>
          ) : null}
        </div>
        <div className={styles.group + " " + styles.studio}>
          <span className={cn("sk-text-body-medium-regular", styles.label)}>View course in:</span>
          <Button
            tone="brand"
            hierarchy="secondary"
            size="sm"
            onClick={() => showToast("Studio opens in a new tab (not in the prototype)")}
          >
            Studio
          </Button>
        </div>
      </div>
      {unknownUser ? (
        <div className={styles.alert}>
          <InlineAlert
            tone="warning"
            title={`There is no user with the username or email address "${unknownUser}" enrolled in this course.`}
          />
        </div>
      ) : null}
    </div>
  );
}
