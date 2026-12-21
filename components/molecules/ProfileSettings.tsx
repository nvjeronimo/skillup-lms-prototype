import * as React from "react";
import Link from "@/lib/router";
import {
  Award,
  ChevronDown,
  ExternalLink,
  FlaskConical,
  LogOut,
  RotateCcw,
  UserPen,
} from "lucide-react";
import { Icon } from "@/lib/icons";
import { useLargeTargets, useLmsStore, type Skin } from "@/lib/store";
import { restartFirstSteps } from "@/lib/first-steps/useFirstSteps";
import { cn } from "@/lib/utils";
import { useDisclosure } from "@/lib/useDisclosure";
import { ThemeSwitch } from "@/components/molecules/ThemeSwitch";
import { setEdxScope, useEdxScope } from "@/lib/edx-scope";
import styles from "./ProfileSettings.module.css";

/*
 * The profile menu, one standard for the platform pages and the player (Nelson, 16 Oct 2026;
 * DS `LMS / Profile Menu`). Same Profile section first (Edit profile, Certificates), same
 * Appearance (brand skin), same Accessibility standards, SkillUp Online and the same footer everywhere; the player adds its
 * preview sections between SkillUp Online and the footer. No learner header since 19 Oct 2026
 * (Nelson): the trigger already shows who is signed in.
 */

/** The brand skins: SKO, Gold (tokens/colors.css), Studio (tokens/direction-studio.css), Harbor
 *  (tokens/skin-harbor.css) and Fluent (tokens/skin-fluent.css). Red went on 26 Oct 2026. */
export const PROFILE_SKINS: { skin: Skin; label: string; dot: string }[] = [
  // DS _Dot (Icon=Dot) binds icon/primary
  { skin: "teal", label: "SKO", dot: styles.dotIconPrimary },
  // DS _Dot (Icon=Dot) binds icon/accent-yellow
  { skin: "gold", label: "Gold", dot: styles.dotAccentYellow },
  // Studio (experimental, Nelson 22 Oct 2026): took Sea's place; its dot is Studio's own primary, the logo's deep teal.
  { skin: "studio", label: "Studio", dot: styles.dotPrimary },
  // Harbor (Nelson, 25 Oct 2026): a hosting-panel look; its dot is its own primary, black.
  { skin: "harbor", label: "Harbor", dot: styles.dotPrimary },
  // Fluent (Nelson, 25 Oct 2026): Fluent 2 web; its dot is its own brand blue.
  { skin: "fluent", label: "Fluent", dot: styles.dotPrimary },
];

/**
 * DS Profile Menu 1.2 (Nelson, 17 Oct 2026): each Brand skin segment is the Button group base
 * Icon=Dot, a 10px dot in the skin's colour before the name. SKO is icon/primary held on the SKO
 * skin (`data-skin="teal"`), so it stays blue whichever skin is on; Gold is the accent icon.
 */
function SkinDot({ skin, dot }: { skin: Skin; dot: string }) {
  const theme = useLmsStore((s) => s.theme);
  return (
    <span
      aria-hidden
      data-skin={skin === "teal" || skin === "harbor" || skin === "fluent" ? skin : undefined}
      data-direction={skin === "studio" ? "studio" : undefined}
      data-theme={skin === "teal" && theme === "dark" ? "dark" : undefined}
      className={cn(styles.dot, dot)}
    />
  );
}

/**
 * The menu's panel: 288 wide, scrolls inside when the window is short. It hangs under the
 * avatar and grows out of the trigger's corner (top right).
 */
export const PROFILE_PANEL = `sk-animate-menu ${styles.panel}`;

/**
 * A menu group. `settings` (DS Profile Menu 1.12, Nelson, 27 Oct 2026): Appearance and
 * Accessibility standards set their items 16 apart, title included; Accessibility standards also
 * pads 16 top and bottom (`roomy`). The link groups keep 12 / 8.
 */
export function ProfileSection({
  title,
  children,
  settings = false,
  roomy = false,
  invented,
}: {
  title: string;
  children: React.ReactNode;
  settings?: boolean;
  roomy?: boolean;
  /** Hidden in the Open edX scope, with why (`data-invented`, lib/edx-scope). */
  invented?: string;
}) {
  return (
    <div data-invented={invented} className={cn(styles.section, roomy && styles.roomy)}>
      <p
        className={cn(
          "sk-text-label-small-medium",
          styles.sectionTitle,
          settings && styles.settingsTitle,
        )}
      >
        {title}
      </p>
      {children}
    </div>
  );
}

/** The public site of SkillUp Online, opened in a new tab from the profile menu. */
export const SKILLUP_ONLINE_URL = "https://skillup.online";

/** A menu row: 44 tall, 16px icon, body-medium/Medium text/muted (as the footer rows). */
const MENU_ROW = `sk-text-body-medium-medium ${styles.menuRow}`;

/**
 * DS Profile Menu 1.8 (Nelson, 24 Oct 2026): the Profile section (Edit profile, Certificates)
 * opens the menu; then Appearance and Accessibility standards (1.7 had them first); then
 * Sign out in a group of its own, its icon icon/error; then SkillUp Online, the public site in a
 * new tab; then the demo footer. Every group has the section padding (12 / 16) and a rule
 * above; the rows keep their own 12 inside.
 */
export function ProfileLinks({ onDone }: { onDone?: () => void }) {
  return (
    <ProfileSection title="Profile">
      <div className={styles.rows}>
        <Link href="/platform/profile" className={MENU_ROW} onClick={onDone}>
          <Icon icon={UserPen} size={16} />
          Edit profile
        </Link>
        <Link href="/platform/certificates" className={MENU_ROW} onClick={onDone}>
          <Icon icon={Award} size={16} />
          {/* "My Certificates" (Nelson, 26 Oct 2026), as the page's title. */}
          My Certificates
        </Link>
      </div>
    </ProfileSection>
  );
}

/** Sign out, a group of its own after Accessibility standards (Open edX's user menu has it, /logout); the learner must always find it. */
export function SignOutLink({ onDone }: { onDone?: () => void }) {
  const showToast = useLmsStore((s) => s.showToast);
  return (
    <div className={styles.group}>
      <button
        type="button"
        className={MENU_ROW}
        onClick={() => {
          showToast("Signed out. In this prototype you stay signed in.");
          onDone?.();
        }}
      >
        <Icon icon={LogOut} size={16} className={styles.signOutIcon} />
        Sign out
      </button>
    </div>
  );
}

export function SkillUpOnlineLink({ onDone }: { onDone?: () => void }) {
  return (
    <div className={styles.group}>
      <a
        href={SKILLUP_ONLINE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={MENU_ROW}
        onClick={onDone}
      >
        <Icon icon={ExternalLink} size={16} />
        SkillUp Online
        <span className="sk-sr-only"> (opens in a new tab)</span>
      </a>
    </div>
  );
}

/**
 * A labelled on/off row rendered as an accessible switch. Mirrors the DS Toggle
 * (1102:4208) Type=Default, Size=sm, Text=True: a 36×20 track (padding 2) with a
 * 16px knob, gap 8 to the label, top-aligned.
 */
export function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={styles.toggleRow}
    >
      {/* Track: bg/primary on, bg/muted off; the knob sits right when on. The off track
          adds a 1px inset border/default ring: the DS bg/muted track and white knob are
          about 1.25:1 against bg/page, below WCAG 1.4.11's 3:1 (DS defect BA-11 on the
          Accessibility Standards switches). The ring is inset, so the box stays 36×20. */}
      <span aria-hidden className={cn(styles.track, checked ? styles.trackOn : styles.trackOff)}>
        {/* Knob: 16px, Elevation/level2 (= Tailwind `shadow`). */}
        <span
          className={cn(
            styles.knob,
            // DS toggle knob binds icon/on-primary when on.
            checked ? styles.knobOn : styles.knobOff,
          )}
        />
      </span>
      <span className={styles.toggleText}>
        <span className={`sk-text-body-medium-medium ${styles.label}`}>{label}</span>
        {hint ? <span className={`sk-text-body-medium-regular ${styles.hint}`}>{hint}</span> : null}
      </span>
    </button>
  );
}

/**
 * DS `Button group` (1046:10171), as in the My Learning status filter: a bg/muted track
 * (padding 4, gap 2, radius 8); the pressed segment is a pill on bg/page with 1px
 * border/subtle and text/primary, the others text/subtle.
 */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  scroll = false,
}: {
  label: string;
  options: { value: T; label: React.ReactNode; aria?: string; className?: string }[];
  value: T;
  onChange: (v: T) => void;
  /**
   * One row that scrolls sideways, segments at their natural width (the five brand skins do not fit
   * the 288 panel; Nelson, 25 Oct 2026: scrollable, like the My Learning filters on a phone). The
   * selected segment is scrolled into view.
   */
  scroll?: boolean;
}) {
  const trackRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const track = trackRef.current;
    if (!scroll || !track) return;
    const on = track.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!on) return;
    const left = on.offsetLeft - track.clientWidth / 2 + on.offsetWidth / 2;
    track.scrollLeft = Math.max(0, left);
  }, [scroll, value]);
  return (
    <div
      ref={trackRef}
      role="group"
      aria-label={label}
      className={cn(styles.segmented, scroll && styles.scroll)}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          aria-label={o.aria}
          onClick={() => onChange(o.value)}
          className={cn(
            // min-w-0: a segment may shrink below its text, which then ends with an ellipsis (Nelson,
            // 23 Oct 2026: the four brand skins overflowed the 288 panel in Studio).
            styles.segment,
            scroll ? styles.segmentScroll : styles.segmentFill,
            // The default gap and padding; an option's own class can override them (the brand
            // skins need tighter ones: styles.skinSegment, declared after it).
            styles.segmentPad,
            o.className ?? "sk-text-body-medium-semibold",
            value === o.value ? styles.segmentOn : styles.segmentOff,
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Staff access, in every profile menu (platform and player), with or without ?demo=1: it shows the
 * staff bar on course pages and in the player. Its own group just above Appearance (Nelson,
 * 12 Dec 2026).
 */
export function StaffAccessSection() {
  const staffAccess = useLmsStore((s) => s.staffAccess);
  const setStaffAccess = useLmsStore((s) => s.setStaffAccess);
  return (
    <div className={styles.group}>
      <ToggleRow
        label="Staff access"
        hint="Show the staff bar (View as, Open in Studio). For the team to test it."
        checked={staffAccess}
        onChange={setStaffAccess}
      />
    </div>
  );
}

/**
 * Appearance in the released menu: only the light / dark theme, and only on a phone (the top bar
 * has it elsewhere). The brand skins moved to the Test environment (Nelson, 21 Dec 2026).
 */
export function AppearanceSection({ showTheme = false }: { showTheme?: boolean }) {
  const theme = useLmsStore((s) => s.theme);
  const setTheme = useLmsStore((s) => s.setTheme);
  if (!showTheme) return null;
  return (
    <ProfileSection title="Appearance" settings>
      <div className={styles.appearance}>
        {/* On a phone the theme is set here too, with the top bar's own control (Nelson, 27 Oct 2026;
            DS Profile Menu 1.10; supporting text 1.12): label on the left, Theme-Switch md on the right. */}
        <div className={styles.themeRow}>
          <span className={styles.themeText}>
            <span className={`sk-text-body-medium-medium ${styles.label}`}>Theme</span>
            <span className={`sk-text-body-medium-regular ${styles.hint}`}>Light and Dark</span>
          </span>
          <ThemeSwitch value={theme} onChange={setTheme} size="md" />
        </div>
      </div>
    </ProfileSection>
  );
}

/** Brand skins: a test option, not released; lives in the Test environment (Nelson, 21 Dec 2026). */
export function BrandSkinSection() {
  const skin = useLmsStore((s) => s.skin);
  const setSkin = useLmsStore((s) => s.setSkin);
  return (
    <ProfileSection title="Brand skin" settings>
      <div className={styles.appearance}>
        <Segmented
          label="Brand skin"
          options={PROFILE_SKINS.map((s) => ({
            value: s.skin,
            // Several skins in the 288 panel: one row that scrolls, each name in full.
            className: `sk-text-body-medium-semibold ${styles.skinSegment}`,
            label: (
              <>
                <SkinDot skin={s.skin} dot={s.dot} />
                <span className={styles.skinName}>{s.label}</span>
              </>
            ),
          }))}
          value={PROFILE_SKINS.some((s) => s.skin === skin) ? skin : "teal"}
          onChange={setSkin}
          scroll
        />
      </div>
    </ProfileSection>
  );
}

/**
 * Accessibility standards: text size and the four switches (the same everywhere). Open edX has no
 * such preferences, but they live in our frontend only (no platform change), so they stay in the
 * Open edX scope: we can and should ship them (Nelson, 29 Oct 2026).
 */
export function AccessibilitySection() {
  const vision = useLmsStore((s) => s.vision);
  const setVision = useLmsStore((s) => s.setVision);
  const textSize = useLmsStore((s) => s.textSize);
  const setTextSize = useLmsStore((s) => s.setTextSize);
  const reduceMotion = useLmsStore((s) => s.reduceMotion);
  const setReduceMotion = useLmsStore((s) => s.setReduceMotion);
  const underlineLinks = useLmsStore((s) => s.underlineLinks);
  const setUnderlineLinks = useLmsStore((s) => s.setUnderlineLinks);
  const largeTargets = useLargeTargets();
  const setLargeTargets = useLmsStore((s) => s.setLargeTargets);
  const sizes = ["md", "lg", "xl"] as const;
  return (
    <ProfileSection title="Accessibility standards" settings roomy>
      {/* 16 between items: each toggle row's own 6 of padding + 4 (+ 6 under Text size). */}
      <div className={styles.accessibility}>
        <div className={`${styles.field} ${styles.textSize}`}>
          <span className={`sk-text-body-medium-medium ${styles.label}`}>Text size</span>
          <Segmented
            label="Text size"
            options={sizes.map((sz, i) => ({
              value: sz,
              label: "A",
              aria: `Text size ${["normal", "large", "extra large"][i]}`,
              className: [
                "sk-text-body-small-semibold",
                "sk-text-body-medium-semibold",
                "sk-text-body-large-semibold",
              ][i],
            }))}
            value={textSize}
            onChange={setTextSize}
          />
        </div>
        <ToggleRow
          label="Colorblind-safe states"
          hint="Red–green safe (deuter + protan)"
          checked={vision === "cvd"}
          onChange={(v) => setVision(v ? "cvd" : "default")}
        />
        <ToggleRow
          label="Reduce motion"
          hint="Turn off animations and transitions"
          checked={reduceMotion}
          onChange={setReduceMotion}
        />
        <ToggleRow
          label="Underline links"
          hint="Don’t rely on color alone"
          checked={underlineLinks}
          onChange={setUnderlineLinks}
        />
        <ToggleRow
          label="Larger touch targets"
          hint="Minimum 44×44 px controls · on by default on mobile"
          checked={largeTargets}
          onChange={setLargeTargets}
        />
      </div>
    </ProfileSection>
  );
}

/**
 * The footer (DS "Footer demo purposes only"): the Beyond Open edX switch, Reset demo and Restart first
 * steps, prototype only.
 * Shown without `?demo=1` again (Nelson, 21 Oct 2026): testers need it to run the assistant's
 * first steps from the start.
 */
export function ProfileFooter({ onDone }: { onDone?: () => void }) {
  const resetDemo = useLmsStore((s) => s.resetDemo);
  const edx = useEdxScope();
  const row = MENU_ROW;
  return (
    <div className={styles.group}>
      {/* The Open edX scope is the default (lib/edx-scope; Nelson, 29 Oct 2026): this switch opts
          in to our improvements and extra features. It switches in place, with no reload, so the
          page stays where it is and the differences show at once (Nelson, 30 Oct 2026). */}
      <ToggleRow
        label="Beyond Open edX"
        hint="Show our improvements and extra features"
        checked={!edx}
        onChange={(on) => setEdxScope(!on)}
      />

      <button
        type="button"
        className={row}
        onClick={() => {
          resetDemo();
          // Reset demo puts the seeded completion back: the first steps start from it.
          restartFirstSteps(Array.from(useLmsStore.getState().completedTopics));
          onDone?.();
        }}
      >
        <Icon icon={RotateCcw} size={16} />
        Reset demo
      </button>
      <button
        type="button"
        className={row}
        onClick={() => {
          restartFirstSteps(Array.from(useLmsStore.getState().completedTopics));
          onDone?.();
        }}
      >
        <Icon icon={RotateCcw} size={16} />
        Restart first steps
      </button>
    </div>
  );
}

/**
 * The Test environment, a menu of its own beside the profile button (Nelson, 21 Dec 2026): the
 * profile menu holds only what will be released; everything the team tries out lives here (ORA
 * settings, demo controls, staff bar, brand skins, personas, Open edX scope, reset).
 */
export function TestEnvironmentMenu({
  children,
  compact = false,
  floating = false,
}: {
  children: React.ReactNode | ((close: () => void) => React.ReactNode);
  compact?: boolean;
  /** The player's phone bar has no room: the button floats at the bottom left instead. */
  floating?: boolean;
}) {
  const { mounted, close, containerRef, triggerProps, panelProps } = useDisclosure();
  return (
    <div ref={containerRef} className={cn(styles.testEnvRoot, floating && styles.testEnvFloating)}>
      <button
        type="button"
        {...triggerProps}
        aria-label="Test environment (not released)"
        title="Test environment (not released)"
        data-hit-band={compact && !floating ? "" : undefined}
        className={cn(
          styles.testEnvTrigger,
          compact && !floating && styles.testEnvTriggerCompact,
          floating && styles.testEnvTriggerFloating,
        )}
      >
        <Icon icon={FlaskConical} size={compact && !floating ? 16 : 18} aria-hidden />
        {!compact || floating ? <span className="sk-text-body-small-semibold">Test</span> : null}
      </button>
      {mounted ? (
        <div
          {...panelProps}
          role="group"
          aria-label="Test environment"
          className={cn(PROFILE_PANEL, floating && styles.testEnvPanelFloating)}
        >
          <div className={styles.testEnvHead}>
            <span className="sk-text-body-small-semibold">Test environment</span>
            <span className={styles.testEnvHint}>Not released · options for the team to try</span>
          </div>
          {typeof children === "function" ? children(close) : children}
        </div>
      ) : null}
    </div>
  );
}
