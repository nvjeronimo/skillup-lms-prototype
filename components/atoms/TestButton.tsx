import * as React from "react";
import { Button, type ButtonProps } from "./Button";
import styles from "./TestButton.module.css";

/**
 * A button that exists only to test the prototype ("Simulate staff grade", "Fill sample
 * answers"): the small Secondary Button with a dashed stroke, so nobody takes it for part of the
 * design (Nelson, 23 Dec 2026). Not a DS component and never in the platform.
 */
export function TestButton({
  className,
  ...rest
}: Omit<ButtonProps, "variant" | "size" | "tone" | "hierarchy" | "iconOnly">) {
  return (
    <Button
      {...rest}
      variant="secondary"
      size="sm"
      className={[styles.testButton, className].filter(Boolean).join(" ")}
      data-test-only=""
    />
  );
}
