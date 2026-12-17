import { pickNextTask } from "@nextup/core";
import {
  ArrowUpDown,
  CalendarRange,
  CircleCheck,
  ClockAlert,
  Columns3,
  Eraser,
  Inbox,
  List,
  ListFilter,
  LogOut,
  Menu,
  Moon,
  Search,
  Sparkles,
  Sun,
  Timer,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchFeatures, type SavedAuth, transcribeClip } from "../api";
import { todayString } from "../dueDates";
import { readFocusCounts } from "../focusTimer";
import { useShortcuts } from "../hooks/useShortcuts";
import { useTasks } from "../hooks/useTasks";
import type { SortOrder } from "../sortTasks";
import { computeStats } from "../stats";
import type { Theme } from "../theme";
import type { Task, TaskPriority } from "../types";
import { completedRoots, groupTasks, longDate, VIEW_TITLES, type View, viewCounts } from "../views";
import { CommandPalette, type PaletteCommand } from "./CommandPalette";
import { CompletedView } from "./CompletedView";
import { Composer } from "./Composer";
import { FocusTimer } from "./FocusTimer";
import { Brand, Sidebar } from "./layout/Sidebar";
import { NextTaskCard } from "./NextTaskCard";
import { PhotoImport } from "./PhotoImport";
import { ProductivityChart } from "./ProductivityChart";
import { StatsBar } from "./StatsBar";
import { TaskList } from "./TaskList";
import { TrashView } from "./TrashView";
import { WeekGrid } from "./WeekGrid";

const DEMO_EMAIL = "demo@fullstack-tasks.app";

const WEEK_LAYOUT_KEY = "nextup-week-layout";

const EMPTY_TEXT: Record<View, string> = {
  all: "Nothing to do. Add a task above.",
  today: "Nothing due today.",
  week: "Nothing due in the next 7 days.",
  overdue: "Nothing overdue.",
  completed: "Finished tasks show up here, grouped by day.",
  trash: "",
};

/** Every empty view says what to do next, with a button that does it. */
const EMPTY_NEXT: Partial<Record<View, { text: string; action: string; to: View }>> = {
  today: {
    text: "Enjoy the free time, or pick something from All tasks.",
    action: "Open All tasks",
    to: "all",
  },
  week: {
    text: "The week is clear. Plan ahead from All tasks.",
    action: "Open All tasks",
    to: "all",
  },
  overdue: {
    text: "You are on track. See what is left for today.",
    action: "Back to Today",
    to: "today",
  },
  completed: { text: "Finish a task and it lands here.", action: "Back to Today", to: "today" },
};

interface WorkspaceProps {
  auth: SavedAuth;
  theme: Theme;
  onToggleTheme: () => void;
  onLogout: () => void;
  onSaveDisplayName: (name: string) => Promise<void>;
}

export function Workspace({
  auth,
  theme,
  onToggleTheme,
  onLogout,
  onSaveDisplayName,
}: WorkspaceProps) {
  const data = useTasks(true, onLogout);
  const { tasks } = data;
  const [view, setView] = useState<View>("today");
  const [priority, setPriority] = useState<TaskPriority | "">("");
  const [sortOrder, setSortOrder] = useState<SortOrder>("priority");
  // "Next 7 days" as a list or as a grid of day columns. Remembered.
  const [weekLayout, setWeekLayout] = useState<"list" | "grid">(() => {
    try {
      return localStorage.getItem(WEEK_LAYOUT_KEY) === "grid" ? "grid" : "list";
    } catch {
      return "list";
    }
  });
  const chooseWeekLayout = useCallback((layout: "list" | "grid") => {
    setWeekLayout(layout);
    try {
      localStorage.setItem(WEEK_LAYOUT_KEY, layout);
    } catch {
      // Private mode: the choice just is not remembered.
    }
  }, []);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [highlightId, setHighlightId] = useState<number | null>(null);
  const [focusTask, setFocusTask] = useState<Task | null>(null);
  const [photoAvailable, setPhotoAvailable] = useState(false);
  const [voiceAvailable, setVoiceAvailable] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const closePhoto = useCallback(() => setPhotoOpen(false), []);

  // Photo import needs a vision key on the server; hide the camera without it.
  useEffect(() => {
    fetchFeatures()
      .then((f) => {
        setPhotoAvailable(f.photoImport);
        setVoiceAvailable(f.voiceTranscribe === true);
      })
      .catch(() => setPhotoAvailable(false));
  }, []);
  const [focusExpanded, setFocusExpanded] = useState(false);
  const [focusCounts, setFocusCounts] = useState<Record<number, number>>(() => readFocusCounts());
  const [confirmingClear, setConfirmingClear] = useState(false);

  const today = todayString();
  const isDemo = auth.email === DEMO_EMAIL;
  const next = useMemo(() => pickNextTask(tasks), [tasks]);
  const stats = useMemo(() => computeStats(tasks, today), [tasks, today]);
  const counts = useMemo(() => viewCounts(tasks, today), [tasks, today]);
  const filtered = useMemo(
    () => (priority ? tasks.filter((t) => t.priority === priority) : tasks),
    [tasks, priority],
  );
  const groups = useMemo(
    () => groupTasks(filtered, view, today, sortOrder),
    [filtered, view, today, sortOrder],
  );
  const doneTasks = useMemo(() => completedRoots(tasks), [tasks]);

  // Browser tab: "(3) Today · NextUp", so the open count shows in the background.
  const baseTitle = `${counts.all > 0 ? `(${counts.all}) ` : ""}${VIEW_TITLES[view]} · NextUp`;
  useEffect(() => {
    document.title = baseTitle;
  }, [baseTitle]);

  const { loadTrash } = data;
  useEffect(() => {
    if (view === "trash") void loadTrash();
  }, [view, loadTrash]);

  // A highlight from the command palette fades after a moment.
  useEffect(() => {
    if (highlightId === null) return;
    document.getElementById(`task-${highlightId}`)?.scrollIntoView({ block: "center" });
    const timer = window.setTimeout(() => setHighlightId(null), 1800);
    return () => window.clearTimeout(timer);
  }, [highlightId]);

  function startFocus(task: Task): void {
    setFocusExpanded(false);
    setFocusTask(task);
  }

  function focusNext(): void {
    if (next) startFocus(next.task);
  }

  useShortcuts({
    onNewTask: () => {
      if (view === "completed" || view === "trash") setView("all");
      requestAnimationFrame(() => document.getElementById("new-title")?.focus());
    },
    onOpenPalette: () => setPaletteOpen(true),
    onToggleTheme,
    onFocusNext: focusNext,
  });

  function pickTask(task: Task): void {
    const root =
      task.parentId === null ? task : (tasks.find((t) => t.id === task.parentId) ?? task);
    setView(root.status === "done" ? "completed" : "all");
    setPriority("");
    setHighlightId(root.id);
  }

  const commands: PaletteCommand[] = [
    { id: "go-all", label: "Go to All tasks", icon: Inbox, run: () => setView("all") },
    { id: "go-today", label: "Go to Today", icon: Sun, run: () => setView("today") },
    { id: "go-week", label: "Go to Next 7 days", icon: CalendarRange, run: () => setView("week") },
    { id: "go-overdue", label: "Go to Overdue", icon: ClockAlert, run: () => setView("overdue") },
    {
      id: "go-completed",
      label: "Go to Completed",
      icon: CircleCheck,
      run: () => setView("completed"),
    },
    { id: "go-trash", label: "Go to Trash", icon: Trash2, run: () => setView("trash") },
    { id: "focus", label: "Focus on Up next", icon: Timer, hint: "F", run: focusNext },
    {
      id: "theme",
      label: theme === "light" ? "Switch to dark mode" : "Switch to light mode",
      icon: theme === "light" ? Moon : Sun,
      hint: "D",
      run: onToggleTheme,
    },
    { id: "logout", label: "Log out", icon: LogOut, run: onLogout },
  ];

  async function clearCompleted(): Promise<void> {
    if (!confirmingClear) {
      setConfirmingClear(true);
      window.setTimeout(() => setConfirmingClear(false), 4000);
      return;
    }
    setConfirmingClear(false);
    await data.clearCompleted();
  }

  const actions = {
    onToggleDone: data.toggleDone,
    onStatusChange: data.setStatus,
    onDelete: data.remove,
    onEdit: data.edit,
    onAddSubtask: data.addSubtask,
    onFocus: startFocus,
  };

  const sidebarProps = {
    view,
    counts,
    onSelectView: setView,
    onOpenPalette: () => setPaletteOpen(true),
    theme,
    onToggleTheme,
    email: auth.email,
    displayName: auth.displayName,
    onSaveDisplayName,
    onLogout,
  };

  const isTaskView = view !== "completed" && view !== "trash";
  const upNext = (
    <NextTaskCard
      next={next}
      onStart={(id) => {
        const task = tasks.find((t) => t.id === id);
        if (task) void data.setStatus(task, "in_progress");
      }}
      onMarkDone={(id) => {
        const task = tasks.find((t) => t.id === id);
        if (task) void data.setStatus(task, "done");
      }}
      onFocus={startFocus}
    />
  );

  function renderBody() {
    if (data.loading) {
      return (
        <div className="skeleton" role="status" aria-busy="true">
          <span className="sr-only">Loading tasks</span>
          <span />
          <span />
          <span />
        </div>
      );
    }
    if (view === "trash") {
      return (
        <TrashView
          tasks={data.trash}
          onRestore={data.restore}
          onPurge={data.purge}
          onEmptyTrash={data.emptyTrash}
          onBack={() => setView("all")}
        />
      );
    }
    if (view === "completed") {
      return doneTasks.length > 0 ? (
        <CompletedView
          tasks={doneTasks}
          onToggleDone={data.toggleDone}
          onDelete={data.remove}
          highlightId={highlightId}
        />
      ) : (
        <div className="empty">
          <EmptyView view="completed" onGo={setView} />
        </div>
      );
    }
    if (view === "week" && weekLayout === "grid") {
      return (
        <WeekGrid
          tasks={tasks}
          today={today}
          overdueCount={counts.overdue}
          onToggleDone={data.toggleDone}
          onShowOverdue={() => setView("overdue")}
        />
      );
    }
    if (groups.length === 0) {
      return (
        <div className="empty">
          {tasks.length === 0 ? (
            <>
              <p className="empty-title">{EMPTY_TEXT.all}</p>
              <p>Or load a few example tasks to see how NextUp picks what comes next.</p>
              <button type="button" className="btn btn-secondary" onClick={data.loadExamples}>
                <Sparkles className="i i-sm ia-twinkle" aria-hidden="true" />
                Load example tasks
              </button>
            </>
          ) : priority ? (
            <>
              <p className="empty-title">No tasks match these filters.</p>
              <button type="button" className="btn btn-secondary" onClick={() => setPriority("")}>
                <X className="i i-sm" aria-hidden="true" />
                Clear filters
              </button>
            </>
          ) : (
            <EmptyView view={view} onGo={setView} />
          )}
        </div>
      );
    }
    return (
      <TaskList
        groups={groups}
        allTasks={tasks}
        focusCounts={focusCounts}
        highlightId={highlightId}
        {...actions}
      />
    );
  }

  return (
    <div className={`shell${focusTask ? " focus-open" : ""}`}>
      <Sidebar {...sidebarProps} />

      {drawerOpen ? (
        <div className="drawer" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            className="drawer-backdrop"
            aria-label="Close menu"
            onClick={() => setDrawerOpen(false)}
          />
          <Sidebar {...sidebarProps} onClose={() => setDrawerOpen(false)} />
        </div>
      ) : null}

      <header className="topbar">
        <button
          type="button"
          className="icon-btn"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open menu"
        >
          <Menu className="i" />
        </button>
        <Brand />
        <span className="spacer" />
        <button
          type="button"
          className="icon-btn"
          onClick={() => setPaletteOpen(true)}
          aria-label="Search or run a command"
        >
          <Search className="i ia-tilt" />
        </button>
      </header>

      <main className="main" id="main">
        <div className={`main-inner${view === "week" && weekLayout === "grid" ? " is-wide" : ""}`}>
          <div className="view-head">
            <div className="view-title">
              <h1>{VIEW_TITLES[view]}</h1>
              <p>
                {longDate(today)}
                {isTaskView ? (
                  <>
                    {" · "}
                    <span className="num">{counts[view]}</span> open
                  </>
                ) : null}
              </p>
            </div>
            {isTaskView && (tasks.length > 0 || view === "week") ? (
              <div className="view-tools">
                {view === "week" ? (
                  <fieldset className="seg">
                    <legend className="sr-only">Layout</legend>
                    <button
                      type="button"
                      aria-pressed={weekLayout === "list"}
                      onClick={() => chooseWeekLayout("list")}
                    >
                      <List className="i i-sm" aria-hidden="true" />
                      List
                    </button>
                    <button
                      type="button"
                      aria-pressed={weekLayout === "grid"}
                      onClick={() => chooseWeekLayout("grid")}
                    >
                      <Columns3 className="i i-sm" aria-hidden="true" />
                      Grid
                    </button>
                  </fieldset>
                ) : null}
                {tasks.length === 0 || (view === "week" && weekLayout === "grid") ? null : (
                  <>
                    <label className="select-ghost">
                      <ListFilter className="i i-sm ia-drop" aria-hidden="true" />
                      <span className="sr-only">Priority</span>
                      <select
                        id="priority-filter"
                        value={priority}
                        onChange={(e) => setPriority(e.target.value as TaskPriority | "")}
                      >
                        <option value="">Any priority</option>
                        <option value="high">High priority</option>
                        <option value="medium">Medium priority</option>
                        <option value="low">Low priority</option>
                      </select>
                    </label>
                    <label className="select-ghost">
                      <ArrowUpDown className="i i-sm ia-flip" aria-hidden="true" />
                      <span className="sr-only">Sort by</span>
                      <select
                        id="sort-order"
                        value={sortOrder}
                        onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                      >
                        <option value="priority">Priority</option>
                        <option value="dueDate">Due date</option>
                        <option value="newest">Newest</option>
                      </select>
                    </label>
                  </>
                )}
              </div>
            ) : null}
            {view === "completed" && doneTasks.length > 0 ? (
              <div className="view-tools">
                <button type="button" className="btn btn-ghost" onClick={clearCompleted}>
                  <Eraser className="i i-sm ia-shake" aria-hidden="true" />
                  {confirmingClear
                    ? "Click again to clear"
                    : `Clear completed (${doneTasks.length})`}
                </button>
              </div>
            ) : null}
          </div>

          {isDemo ? (
            <p role="status" className="banner">
              Shared demo account: anything you change here is visible to everyone.
            </p>
          ) : null}
          {data.error ? (
            <p role="alert" className="banner banner-error">
              {data.error}
              <button
                type="button"
                className="icon-btn"
                onClick={data.dismissError}
                aria-label="Dismiss"
              >
                <X className="i i-sm" />
              </button>
            </p>
          ) : null}

          {isTaskView && !data.loading ? <div className="mobile-only">{upNext}</div> : null}

          {isTaskView ? (
            <Composer
              key={view}
              onCreate={data.create}
              defaultDueDate={view === "today" ? today : null}
              onPhoto={photoAvailable ? () => setPhotoOpen(true) : undefined}
              onTranscribe={voiceAvailable ? transcribeClip : undefined}
            />
          ) : null}

          {renderBody()}
        </div>
      </main>

      <aside className="rail" aria-label="Insights">
        {upNext}
        <StatsBar stats={stats} />
        <ProductivityChart stats={data.productivity} />
      </aside>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        tasks={tasks}
        commands={commands}
        onCreate={(title) =>
          void data.create({
            title,
            description: "",
            priority: "medium",
            dueDate: view === "today" ? today : null,
            dueTime: null,
            repeat: "none",
            area: null,
          })
        }
        onPickTask={pickTask}
      />

      {photoOpen ? <PhotoImport onCreate={data.create} onClose={closePhoto} /> : null}

      {focusTask ? (
        <FocusTimer
          task={focusTask}
          baseTitle={baseTitle}
          expanded={focusExpanded}
          onToggleExpanded={() => setFocusExpanded((v) => !v)}
          onClose={() => setFocusTask(null)}
          onMarkDone={(id) => {
            setFocusTask(null);
            const task = tasks.find((t) => t.id === id);
            if (task) void data.setStatus(task, "done");
          }}
          onSessionRecorded={(taskId, count) =>
            setFocusCounts((current) => ({ ...current, [taskId]: count }))
          }
        />
      ) : null}

      {data.undo ? (
        <div className="toast" role="status">
          <span>{data.undo.label}</span>
          <button type="button" className="btn btn-ghost" onClick={data.undoDelete}>
            <Undo2 className="i i-sm ia-back" aria-hidden="true" />
            Undo
          </button>
        </div>
      ) : null}
    </div>
  );
}

function EmptyView({ view, onGo }: { view: View; onGo: (view: View) => void }) {
  const next = EMPTY_NEXT[view];
  return (
    <>
      <p className="empty-title">{EMPTY_TEXT[view]}</p>
      {next ? (
        <>
          <p>{next.text}</p>
          <button type="button" className="btn btn-secondary" onClick={() => onGo(next.to)}>
            {next.action}
          </button>
        </>
      ) : null}
    </>
  );
}
