import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "@/lib/router";
import { Search } from "lucide-react";
import { EmptyState } from "@/components/atoms/EmptyState";
import { CourseRowCard } from "@/components/platform/CourseRowCard";
import { PlatformTabs, platformPanelId, platformTabId } from "@/components/platform/PlatformTabs";
import { useLmsStore } from "@/lib/store";
import {
  MY_LEARNING_DEFAULT_VIEW,
  MY_LEARNING_TAB_KEY,
  myLearningFirstTab,
  myLearningPrograms,
  myLearningSearch,
  myLearningStateOf,
  myLearningStatusFilters,
  myLearningStatusOrder,
  type MyLearningStatusFilter,
  myLearningTabs,
  type MyLearningTab,
  type MyLearningView,
} from "@/lib/platform/my-learning";
import type { MyLearningCourseRow } from "@/lib/platform/my-learning-rows";
import { cn } from "@/lib/utils";
import { scrollToElement } from "@/lib/scrollToElement";
import { staggerStyle } from "@/lib/motion/stagger";
import { useEqualHeights } from "@/lib/useEqualHeights";
import { HarborCourseTable, HarborProgramTable } from "@/components/platform/harbor/HarborCourseTable";
import { ProgramCard } from "./ProgramCard";
import { StickyToolbar } from "@/components/platform/StickyToolbar";
import { SearchField } from "./SearchField";
import { ViewToggle } from "./ViewToggle";
import styles from "./MyLearningCollection.module.css";

const ID_BASE = "my-learning";

/* Grid: 3 columns on desktop, 2 on tablet, 1 on mobile, grid-gap apart (DS Layout/*). */
/* The status filter's track (DS Button group); its skeleton reuses it. */
export const MY_LEARNING_FILTER_TRACK = styles.filterTrack;
export const MY_LEARNING_GRID = styles.grid;
/* List: one column, grid-gap apart. */
const LIST = styles.list;

/* The row is the target of its card's title link: it shows it on hover, as the card did. */
const ROW_HOVER = styles.row;
/* A card coming into the list rises a nudge (4px), one after the other (staggerStyle). */
const ROW_ENTER = "sk-animate-rise sk-rise-nudge sk-enter-only";

const matches = (title: string, query: string) => title.toLowerCase().includes(query);

/**
 * The Collection of My Learning (6394:16636 and siblings): Toolbar + the cards of the
 * selected tab, stack-gap apart (DS Layout/*, Nelson 25 Oct 2026).
 * Toolbar (Nelson, 13 Oct 2026): the Tabs alone on the first row, on a 1px border/subtle rule
 * across the width, 8 above. Second row: the status filter on the left, Search (320 on
 * desktop, 240 on tablet) and the Grid / List toggle on the right. Mobile: the tabs, the
 * search at full width, then the filter and the toggle on one row, 16 apart.
 * The tab and the view live in the URL (`?tab=programs`, `?view=list`; the drawn defaults,
 * Courses and Grid, leave it clean). Search filters the cards of the selected tab by title.
 * The view switch shows at every width (Nelson, 22 Dec 2026; hidden on a phone from 23 Oct 2026).
 * List on a tablet: course rows take the stacked list card (progress above the Up next box),
 * program cards their list layout. On a phone both stack under a small picture, and each row of
 * the table does too, so nothing scrolls sideways.
 *
 * Status filter (decided by Nelson on 13 Oct 2026; it replaced the three sections of the same
 * day, which spread the cards and made the learner scroll): one list per tab, always ordered
 * In progress, Not started, Completed, and a DS `Button group` under the toolbar that keeps
 * the cards of one state (All by default). It works together with the search and the view.
 * On mobile the four segments are wider than the screen: the track fills the width and the
 * segments scroll sideways inside it.
 * The Browse catalog tile is hidden for now.
 *
 * Courses (decided by Nelson on 11 Oct 2026): every course is a DS `Course-Row`, not the
 * course card on its own: `Breakpoint` Desktop in the list, Compact in the grid and at every
 * width below desktop. All rows start closed and each opens on its own; the grid aligns its
 * rows at the top, so an opened row grows alone and the rows beside it keep their height.
 * The rows come from the page (lib/platform/my-learning-rows, read on the server).
 *
 * Arrival (motion-matrix §7.9): on the page's first visit the tabs, the toolbar and the panel
 * rise after the title (`data-arrive` 1–3); a filter, a search or a tab change later only
 * cross-fades the cards, as before.
 */
export function MyLearningCollection({ courseRows }: { courseRows: MyLearningCourseRow[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const showToast = useLmsStore((s) => s.showToast);
  // `?q=`: a search from Harbor's top bar lands here with its words (25 Oct 2026).
  const [query, setQuery] = React.useState(() => params.get("q") ?? "");
  const paramQ = params.get("q");
  React.useEffect(() => {
    if (paramQ !== null) setQuery(paramQ);
  }, [paramQ]);
  // A link may open the list on a status (the Dashboard glance figures: ?status=in-progress|completed).
  const linkedStatus = params.get("status");
  const [status, setStatus] = React.useState<MyLearningStatusFilter>(
    myLearningStatusFilters.some((f) => f.id === linkedStatus) ? (linkedStatus as MyLearningStatusFilter) : "all",
  );
  // The rows opened by the learner, by course id: the grid and the list show the same ones.
  const [openRows, setOpenRows] = React.useState<Set<string>>(() => new Set());
  const toggleRow = (id: string) =>
    setOpenRows((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // The tab: `?tab=` when the link says one; otherwise the one the learner last opened (kept in
  // this browser); the first time, Programs when they are enrolled in one (Nelson, 16 Oct 2026).
  const paramTab = params.get("tab");
  const linkedTab: MyLearningTab | null =
    paramTab === "programs" || paramTab === "courses" ? paramTab : null;
  const [storedTab, setStoredTab] = React.useState<MyLearningTab | null>(null);
  React.useEffect(() => {
    try {
      const v = localStorage.getItem(MY_LEARNING_TAB_KEY);
      if (v === "programs" || v === "courses") setStoredTab(v);
    } catch {
      /* storage blocked: the first-time rule applies */
    }
  }, []);
  const tab: MyLearningTab =
    linkedTab ?? storedTab ?? myLearningFirstTab(myLearningPrograms.length);
  const rememberTab = (t: MyLearningTab) => {
    setStoredTab(t);
    try {
      localStorage.setItem(MY_LEARNING_TAB_KEY, t);
    } catch {
      /* see above */
    }
  };
  React.useEffect(() => {
    if (linkedTab) rememberTab(linkedTab);
  }, [linkedTab]);
  // `?view=grid` too: a synthetic persona can open on the list (Nelson, 25 Oct 2026), and the grid is then the one asked for.
  const viewParam = params.get("view");
  const view: MyLearningView =
    viewParam === "list" || viewParam === "grid" || viewParam === "table" ? viewParam : MY_LEARNING_DEFAULT_VIEW;
  // The table view (Harbor first, every skin since 26 Oct 2026, Nelson), on Courses and Programs.
  const tableView = view === "table";

  const setParam = (key: "tab" | "view", value: string, fallback: string) => {
    const next = new URLSearchParams(params.toString());
    if (value === fallback) next.delete(key);
    else next.set(key, value);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const needle = query.trim().toLowerCase();
  const inStatus = (pct: number | null) => status === "all" || myLearningStateOf(pct) === status;
  const byState = (a: number | null, b: number | null) =>
    myLearningStatusOrder.indexOf(myLearningStateOf(a)) -
    myLearningStatusOrder.indexOf(myLearningStateOf(b));
  // Always In progress, then Not started, then Completed; the data order holds inside a state.
  const courses = courseRows
    .filter((row) => matches(row.card.title, needle) && inStatus(row.card.progressPct))
    .sort((a, b) => byState(a.card.progressPct, b.card.progressPct));
  const programs = myLearningPrograms
    .filter((p) => matches(p.title, needle) && inStatus(p.progressPct))
    .sort((a, b) => byState(a.progressPct, b.progressPct));
  const statusLabel = myLearningStatusFilters.find((f) => f.id === status)?.label ?? "";
  const shown = tab === "courses" ? courses.length : programs.length;
  const noun = tab === "courses" ? "courses" : "programs";

  const tabs = myLearningTabs.map((t) => ({
    ...t,
    count: t.id === "courses" ? courseRows.length : myLearningPrograms.length,
  }));

  const notInPrototype = (name: string) => showToast(`${name} is not part of this prototype yet`);

  const listView = view === "list";
  // The filter track says when segments wait past its right edge (a phone): its end fades.
  const filterRef = React.useRef<HTMLDivElement>(null);
  const [filterMore, setFilterMore] = React.useState(false);
  const readFilterMore = React.useCallback(() => {
    const el = filterRef.current;
    if (el) setFilterMore(el.scrollWidth - el.clientWidth - el.scrollLeft > 4);
  }, []);
  React.useEffect(() => {
    const el = filterRef.current;
    if (!el) return;
    readFilterMore();
    const ro = new ResizeObserver(readFilterMore);
    ro.observe(el);
    return () => ro.disconnect();
  }, [readFilterMore]);
  // Every card has the height of the tallest one, in the grid and in the list (course rows; a title can take two lines).
  // Not on a phone (below md, one column): there the cards keep their own height (25 Oct 2026).
  const gridRef = useEqualHeights<HTMLDivElement>(
    "[data-card-grid]",
    [tab, status, needle, view, courses.length, programs.length],
    { minWidth: 768 },
  );

  return (
    <section aria-label="My courses and programs" className={styles.collection}>
      {/* The tabs and the filter row stay at hand: stuck to the top on scroll up (StickyToolbar). */}
      <StickyToolbar bleed className={styles.toolbar}>
        {/* Row 1: the tabs on their 1px border/subtle rule, across the whole width.
          The Size=sm tabs already grow their target to 44 upwards, so the "larger targets"
          min-height is switched off on them: it would make the 32px row 44 tall. */}
        <div
          data-arrive={1}
          className={styles.tabsRow}
        >
          {/* DS Horizontal tabs with a count badge: Size=sm on mobile, md from tablet up. The rule
            is the border of this row, and only the selected panel is rendered. */}
          <PlatformTabs
            tabs={tabs}
            value={tab}
            onChange={(id) => {
              rememberTab(id as MyLearningTab);
              setParam("tab", id, "");
            }}
            size="responsive"
            rule="parent"
            panels="selected"
            idBase={ID_BASE}
            ariaLabel="My learning"
          />
        </div>

        {/* Row 2 (Nelson, 13 Oct 2026): the status filter on the left, the search and the Grid /
          List toggle on the right, 24 apart. Mobile: the search at full width, then the filter and the toggle. */}
        {/* One row from lg up. On a tablet the filter, the search and the view switch did not fit
            one row and the switch ran off the right edge (Nelson, 3 Nov 2026): below lg
            the search has its own row (400 cap) and the filter and the switch share the next one,
            level also when the stuck bar folds the search away (Nelson, 22 Dec 2026). */}
        <div
          data-arrive={2}
          className={styles.filterRow}
        >
          {/* DS `Button group`: a bg/muted track (padding 4, gap 2, radius 8); the pressed segment is a
            pill on bg/page with 1px border/subtle and text/primary. Segments 32 tall, 44 on mobile.
            Mobile (Nelson, 13 Oct 2026, Figma 7187:37067): the track fills the width and stays
            put; the segments scroll sideways inside it and the last one is cut at its right edge,
            which is the cue that there is more. No scrollbar is drawn. */}
          <div className={styles.filterSlot}>
            <div
              role="group"
              aria-label={`Filter ${noun} by status`}
              ref={filterRef}
              onScroll={readFilterMore}
              data-more={filterMore ? "" : undefined}
              className={MY_LEARNING_FILTER_TRACK}
            >
              {myLearningStatusFilters.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={status === item.id}
                  onClick={() => setStatus(item.id)}
                  // A segment reached with the keyboard comes into the track when it was cut off.
                  onFocus={(e) => scrollToElement(e.currentTarget, "nearest")}
                  className={cn(
                    "sk-text-body-medium-semibold",
                    styles.segment,
                    status === item.id ? styles.segmentPressed : styles.segmentRest,
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          {/* Stuck to the top, the bar keeps the tabs and the filter; the search steps out unless it holds a query. */}
          <div className={styles.searchSlot}>
            <div data-hide-when-stuck="" data-keep={query ? "" : undefined} className={styles.searchHolder}>
              <SearchField
                value={query}
                onChange={setQuery}
                label={myLearningSearch.placeholder}
                className={styles.search}
              />
            </div>
            <ViewToggle
              view={view}
              withTable
              onChange={(next) => setParam("view", next, MY_LEARNING_DEFAULT_VIEW)}
              className={styles.viewToggle}
            />
          </div>
        </div>
      </StickyToolbar>

      <div
        data-arrive={3}
        role="tabpanel"
        id={platformPanelId(ID_BASE, tab)}
        aria-labelledby={platformTabId(ID_BASE, tab)}
      >
        {/* The card titles are h3: this h2 (the tab's own name) keeps the outline h1 → h2 → h3. */}
        <h2 className="sk-sr-only">{myLearningTabs.find((t) => t.id === tab)?.label ?? noun}</h2>
        {/* Tells assistive tech how many cards the search or the filter left. */}
        <p role="status" className="sk-sr-only">
          {needle
            ? `${shown} ${noun} match “${query.trim()}”`
            : status !== "all"
              ? `${statusLabel}: ${shown} ${shown === 1 ? noun.slice(0, -1) : noun}`
              : ""}
        </p>

        {/* A new filter or tab cross-fades the cards; the cards rise one after the other. */}
        <div key={`${tab}-${status}`} ref={gridRef} className="sk-animate-fade sk-enter-only">
          {shown === 0 ? (
            <EmptyState
              icon={Search}
              title={needle ? `No ${noun} match “${query.trim()}”` : `No ${noun} here`}
              description={
                needle
                  ? "Check the spelling or search for another title."
                  : `None of your ${noun} is “${statusLabel}” right now. Choose All to see every one.`
              }
            />
          ) : tab === "courses" ? (
            <>
              {tableView ? (
                <div className={styles.table}>
                  <HarborCourseTable courses={courses.map((r) => r.card)} onAction={(c) => notInPrototype(c.cta)} />
                </div>
              ) : null}
              {/* items-start: an opened row does not stretch the rows of its line. */}
              {view === "grid" ? (
              <ul className={cn(MY_LEARNING_GRID, styles.gridTop)}>
                {courses.map((row, i) => (
                  <CourseRowCard
                    key={row.card.id}
                    {...row}
                    breakpoint="compact"
                    open={openRows.has(row.card.id)}
                    onToggle={() => toggleRow(row.card.id)}
                    className={cn(ROW_HOVER, ROW_ENTER)}
                    style={staggerStyle(i, courses.length)}
                  />
                ))}
              </ul>
              ) : null}
              {listView ? (
                <ul className={LIST}>
                  {courses.map((row, i) => (
                    <CourseRowCard
                      key={row.card.id}
                      {...row}
                      breakpoint="desktop"
                      open={openRows.has(row.card.id)}
                      onToggle={() => toggleRow(row.card.id)}
                      className={cn(ROW_HOVER, ROW_ENTER)}
                      style={staggerStyle(i, courses.length)}
                    />
                  ))}
                </ul>
              ) : null}
              {/* The Browse catalog tile is hidden (Nelson, 13 Oct 2026): that way out has not been
                  discussed yet. `BrowseTile` and its copy stay in the code for when it is. */}
            </>
          ) : (
            <>
              {/* Every program card has the same height, whatever its state or title (useEqualHeights). */}
              {tableView ? (
                <div className={styles.table}>
                  <HarborProgramTable programs={programs} onAction={(p) => notInPrototype(p.cta)} />
                </div>
              ) : null}
              {view === "grid" ? (
              <ul className={cn(MY_LEARNING_GRID, styles.gridTop)}>
                {programs.map((program, i) => (
                  <li
                    key={program.id}
                    className={cn(styles.programItem, ROW_ENTER)}
                    style={staggerStyle(i, programs.length)}
                  >
                    <ProgramCard
                      program={program}
                      layout="grid"
                      onAction={() => notInPrototype(program.cta)}
                    />
                  </li>
                ))}
              </ul>
              ) : null}
              {listView ? (
                <ul className={LIST}>
                  {programs.map((program, i) => (
                    <li
                      key={program.id}
                      className={ROW_ENTER}
                      style={staggerStyle(i, programs.length)}
                    >
                      <ProgramCard
                        program={program}
                        layout="list"
                        onAction={() => notInPrototype(program.cta)}
                      />
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
