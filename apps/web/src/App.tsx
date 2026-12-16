import {
  ArrowUpDown,
  CalendarDays,
  CalendarRange,
  Check,
  ClockAlert,
  Eraser,
  LayoutList,
  type LucideIcon,
  Moon,
  Search,
  Sun,
  Trash2,
  Undo2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  clearAuth,
  createTask,
  deleteTask,
  enterDemo,
  fetchTaskStats,
  fetchTasks,
  fetchTrash,
  purgeTask,
  readAuth,
  restoreTask,
  type SavedAuth,
  saveAuth,
  seedExampleTasks,
  updateDisplayName,
  updateTask,
} from "./api";
import { AccountMenu } from "./components/AccountMenu";
import { AuthForm } from "./components/AuthForm";
import { CompletedView } from "./components/CompletedView";
import { FocusTimer } from "./components/FocusTimer";
import { NextTaskCard } from "./components/NextTaskCard";
import { ProductivityChart } from "./components/ProductivityChart";
import { StatsBar } from "./components/StatsBar";
import { TaskForm } from "./components/TaskForm";
import { type TaskEditInput, TaskList } from "./components/TaskList";
import { TrashView } from "./components/TrashView";
import { type DateView, filterByDateView, todayString } from "./dueDates";
import { readFocusCounts } from "./focusTimer";
import { pickNextTask } from "./nextTask";
import { type SortOrder, sortTasks } from "./sortTasks";
import { computeStats } from "./stats";
import { useTheme } from "./theme";
import type { ProductivityStats, RepeatRule, Task, TaskPriority, TaskStatus } from "./types";

const APP_NAME = "NextUp";
const DEMO_EMAIL = "demo@fullstack-tasks.app";

function isAuthError(err: unknown): boolean {
  return err instanceof Error && err.message.startsWith("Please log in");
}

function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.tagName !== "string") return false;
  // Only text-like fields count as typing: a focused checkbox or button
  // must not swallow shortcuts like "n" or "/".
  if (el.tagName === "TEXTAREA" || el.tagName === "SELECT") return true;
  if (el.tagName === "INPUT") {
    const type = (el as HTMLInputElement).type;
    return ["text", "password", "email", "search", "tel", "url", "number", "date"].includes(type);
  }
  return el.isContentEditable;
}

export function App() {
  const { theme, toggleTheme } = useTheme();
  const [auth, setAuth] = useState<SavedAuth | null>(() => readAuth());
  const [tasks, setTasks] = useState<Task[]>([]);
  const [statusFilter, setStatusFilter] = useState<TaskStatus | "">("");
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | "">("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [dateView, setDateView] = useState<DateView>("all");
  const [sortOrder, setSortOrder] = useState<SortOrder>("priority");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [demoBusy, setDemoBusy] = useState(false);
  const [focusTask, setFocusTask] = useState<Task | null>(null);
  const [focusExpanded, setFocusExpanded] = useState(false);
  const [focusCounts, setFocusCounts] = useState<Record<number, number>>(() => readFocusCounts());
  const [productivity, setProductivity] = useState<ProductivityStats | null>(null);
  // Undo for deletes: the ids of the deleted roots are kept for 5 seconds
  // so the toast can bring them back from the trash. "Clear completed"
  // uses the same mechanism.
  const [undo, setUndo] = useState<{ rootIds: number[]; label: string } | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [showTrash, setShowTrash] = useState(false);
  const [trashTasks, setTrashTasks] = useState<Task[]>([]);
  const [trashLoading, setTrashLoading] = useState(false);

  const isDemo = auth?.email === DEMO_EMAIL;
  const today = todayString();

  // Wait for the user to stop typing before filtering, so one keystroke
  // does not re-filter the whole list.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(async () => {
    if (!auth) return;
    setLoading(true);
    setError("");
    try {
      // One fetch, all tasks: filtering, date views and sorting all happen
      // in the browser, so subtasks always stay next to their parent.
      const data = await fetchTasks();
      setTasks(data);
      // The chart is a bonus: if its fetch fails, the list still works.
      try {
        setProductivity(await fetchTaskStats());
      } catch {
        setProductivity(null);
      }
    } catch (err) {
      if (isAuthError(err)) {
        clearAuth();
        setAuth(null);
        return;
      }
      setError(err instanceof Error ? err.message : "Could not load tasks.");
    } finally {
      setLoading(false);
    }
  }, [auth]);

  const nextTask = useMemo(() => pickNextTask(tasks), [tasks]);
  const stats = useMemo(() => computeStats(tasks, today), [tasks, today]);

  // Visible tasks: search + status + priority + date view, then sorted.
  const visibleTasks = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    const filtered = tasks.filter((task) => {
      if (statusFilter && task.status !== statusFilter) return false;
      if (priorityFilter && task.priority !== priorityFilter) return false;
      if (
        q &&
        !task.title.toLowerCase().includes(q) &&
        !(task.description ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    return sortTasks(filterByDateView(filtered, dateView, today), sortOrder);
  }, [tasks, statusFilter, priorityFilter, debouncedSearch, dateView, sortOrder, today]);

  const doneCount = tasks.filter((t) => t.status === "done").length;
  const openCount = tasks.length - doneCount;

  // A new focus task starts collapsed (slim bar on phones).
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset on purpose when the task changes
  useEffect(() => {
    setFocusExpanded(false);
  }, [focusTask?.id]);

  // Browser tab title: "(3) NextUp" so the open-task count is
  // visible even when the tab is in the background. The focus timer
  // temporarily replaces it with the countdown while it runs.
  const baseTitle = auth ? (openCount > 0 ? `(${openCount}) ${APP_NAME}` : APP_NAME) : APP_NAME;
  useEffect(() => {
    document.title = baseTitle;
  }, [baseTitle]);

  useEffect(() => {
    void load();
  }, [load]);

  // Keyboard shortcuts: n = new task, / = search, d = dark mode,
  // f = focus on the suggested next task.
  // They do nothing while typing in a field, so they never hijack input.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      if (!auth) return;
      if (event.key === "n") {
        event.preventDefault();
        document.getElementById("new-title")?.focus();
      } else if (event.key === "/") {
        event.preventDefault();
        document.getElementById("search")?.focus();
      } else if (event.key === "d") {
        event.preventDefault();
        toggleTheme();
      } else if (event.key === "f") {
        event.preventDefault();
        const next = pickNextTask(tasks);
        if (next) setFocusTask(next.task);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [auth, toggleTheme, tasks]);

  function handleAuth(email: string, token: string, displayName: string | null) {
    saveAuth(token, email, displayName);
    setAuth({ token, email, displayName });
  }

  async function handleDemo() {
    setError("");
    setDemoBusy(true);
    try {
      const result = await enterDemo();
      handleAuth(result.user.email, result.token, result.user.displayName);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open the demo.");
    } finally {
      setDemoBusy(false);
    }
  }

  function handleLogout() {
    clearAuth();
    setAuth(null);
    setTasks([]);
    setProductivity(null);
    setUndo(null);
    setError("");
  }

  async function handleSaveDisplayName(displayName: string) {
    const user = await updateDisplayName(displayName);
    if (!auth) return;
    saveAuth(auth.token, auth.email, user.displayName);
    setAuth({ token: auth.token, email: auth.email, displayName: user.displayName });
  }

  async function handleCreate(input: {
    title: string;
    description: string;
    priority: TaskPriority;
    dueDate: string | null;
    repeat: RepeatRule;
  }) {
    try {
      await createTask(input);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the task.");
    }
  }

  async function handleToggleDone(task: Task) {
    const next: TaskStatus = task.status === "done" ? "todo" : "done";
    try {
      await updateTask(task.id, { status: next });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the task.");
    }
  }

  async function handleStatusChange(task: Task, status: TaskStatus) {
    try {
      await updateTask(task.id, { status });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the task.");
    }
  }

  function showUndo(rootIds: number[], label: string): void {
    if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
    setUndo({ rootIds, label });
    undoTimerRef.current = window.setTimeout(() => setUndo(null), 5000);
  }

  async function handleUndo(): Promise<void> {
    if (!undo) return;
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    const rootIds = undo.rootIds;
    setUndo(null);
    try {
      // Restore brings the task (and its subtasks) back from the trash,
      // with the same ids — nothing is re-created, nothing is lost.
      await Promise.all(rootIds.map((id) => restoreTask(id)));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not undo the delete.");
    }
  }

  async function handleDelete(task: Task) {
    try {
      await deleteTask(task.id);
      showUndo([task.id], `Deleted "${task.title}".`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the task.");
    }
  }

  async function handleEdit(task: Task, input: TaskEditInput) {
    try {
      await updateTask(task.id, {
        title: input.title,
        description: input.description,
        dueDate: input.dueDate,
        repeat: input.repeat,
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the task.");
    }
  }

  async function handleAddSubtask(parent: Task, title: string) {
    try {
      await createTask({ title, priority: parent.priority, parentId: parent.id });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the subtask.");
    }
  }

  async function handleLoadExamples() {
    try {
      await seedExampleTasks();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load example tasks.");
    }
  }

  async function handleClearCompleted() {
    if (!confirmingClear) {
      setConfirmingClear(true);
      return;
    }
    setConfirmingClear(false);
    // Deleting a done parent also deletes its subtasks, so only delete
    // each done root once; the undo restores those roots (with subtasks).
    const doneParents = tasks.filter((t) => t.status === "done" && t.parentId === null);
    const doneParentIds = new Set(doneParents.map((t) => t.id));
    const deletedCount = tasks.filter(
      (t) => t.status === "done" || (t.parentId !== null && doneParentIds.has(t.parentId)),
    ).length;
    const toDelete = tasks.filter(
      (t) => t.status === "done" && (t.parentId === null || !doneParentIds.has(t.parentId)),
    );
    try {
      await Promise.all(toDelete.map((t) => deleteTask(t.id)));
      showUndo(
        toDelete.map((t) => t.id),
        `Cleared ${deletedCount} completed ${deletedCount === 1 ? "task" : "tasks"}.`,
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not clear completed tasks.");
    }
  }

  async function handleStartNext(taskId: number) {
    try {
      await updateTask(taskId, { status: "in_progress" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the task.");
    }
  }

  async function handleMarkDoneNext(taskId: number) {
    try {
      await updateTask(taskId, { status: "done" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the task.");
    }
  }

  function handleClearFilters() {
    setStatusFilter("");
    setPriorityFilter("");
    setSearch("");
    setDebouncedSearch("");
    setDateView("all");
  }

  function handleStartFocus(task: Task) {
    setFocusTask(task);
  }

  function handleFocusSessionRecorded(taskId: number, count: number) {
    setFocusCounts((current) => ({ ...current, [taskId]: count }));
  }

  async function handleFocusMarkDone(taskId: number) {
    setFocusTask(null);
    try {
      await updateTask(taskId, { status: "done" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the task.");
    }
  }

  async function loadTrash() {
    setTrashLoading(true);
    try {
      setTrashTasks(await fetchTrash());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the trash.");
    } finally {
      setTrashLoading(false);
    }
  }

  function handleShowTrash() {
    setShowTrash(true);
    void loadTrash();
  }

  async function handleRestore(task: Task) {
    try {
      await restoreTask(task.id);
      await loadTrash();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not restore the task.");
    }
  }

  async function handlePurge(task: Task) {
    try {
      await purgeTask(task.id);
      await loadTrash();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the task.");
    }
  }

  async function handleEmptyTrash() {
    try {
      await Promise.all(trashTasks.map((t) => purgeTask(t.id)));
      await loadTrash();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not empty the trash.");
    }
  }

  const dateViews: { id: DateView; label: string; icon: LucideIcon }[] = [
    { id: "all", label: "All", icon: LayoutList },
    { id: "today", label: "Today", icon: CalendarDays },
    { id: "week", label: "Next 7 days", icon: CalendarRange },
    { id: "overdue", label: "Overdue", icon: ClockAlert },
  ];

  return (
    <>
      <header className="app-header">
        <div className="app-header-inner">
          <span className="logo-mark" aria-hidden="true">
            <Check size={20} color="#ffffff" strokeWidth={2.5} />
          </span>
          <div>
            <h1>{APP_NAME}</h1>
            <p>
              {auth
                ? "Your tasks, private to your account."
                : "A small task manager. Log in to see your tasks."}
            </p>
          </div>
          <div className="app-header-actions">
            <button
              type="button"
              className="btn btn-secondary theme-toggle"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              aria-pressed={theme === "dark"}
            >
              {theme === "light" ? (
                <>
                  <Moon size={15} />
                  Dark mode
                </>
              ) : (
                <>
                  <Sun size={15} />
                  Light mode
                </>
              )}
            </button>
            {auth ? (
              <AccountMenu
                email={auth.email}
                displayName={auth.displayName}
                onSaveDisplayName={handleSaveDisplayName}
                onLogout={handleLogout}
              />
            ) : null}
          </div>
        </div>
      </header>
      <main
        className={
          focusTask ? `app app-focus-open${focusExpanded ? " app-focus-expanded" : ""}` : "app"
        }
      >
        {!auth ? (
          <div className="auth-layout">
            <div className="auth-hero">
              <span className="logo-mark" aria-hidden="true">
                <Check size={30} color="#ffffff" strokeWidth={2.5} />
              </span>
              <h2>Organize your tasks and know what to do next.</h2>
              <div className="auth-features">
                <span className="auth-feature">
                  <Check size={14} color="#4f46e5" strokeWidth={2.5} />
                  Private accounts
                </span>
                <span className="auth-feature">
                  <Check size={14} color="#4f46e5" strokeWidth={2.5} />
                  Smart priorities
                </span>
                <span className="auth-feature">
                  <Check size={14} color="#4f46e5" strokeWidth={2.5} />
                  Next-task pick
                </span>
              </div>
            </div>
            {demoBusy ? <p>Opening the demo…</p> : null}
            {error ? (
              <p role="alert" className="error">
                {error}
              </p>
            ) : null}
            <AuthForm onAuth={handleAuth} onDemo={handleDemo} />
          </div>
        ) : (
          <>
            {isDemo ? (
              <p role="status" className="demo-banner">
                Shared demo account — anything you change here is visible to everyone.
              </p>
            ) : null}

            <section className="card">
              <h2>Add a task</h2>
              <TaskForm onCreate={handleCreate} />
            </section>

            {!loading && !error ? (
              <>
                <StatsBar stats={stats} />
                <NextTaskCard
                  next={nextTask}
                  onStart={handleStartNext}
                  onMarkDone={handleMarkDoneNext}
                  onFocus={handleStartFocus}
                />
                <ProductivityChart stats={productivity} />
              </>
            ) : null}

            {showTrash ? (
              <section className="card">
                <h2>Trash</h2>
                {trashLoading ? (
                  <p>Loading trash…</p>
                ) : (
                  <TrashView
                    tasks={trashTasks}
                    onRestore={handleRestore}
                    onPurge={handlePurge}
                    onEmptyTrash={handleEmptyTrash}
                    onBack={() => setShowTrash(false)}
                  />
                )}
              </section>
            ) : (
              <section className="card">
                <h2>Tasks</h2>
                {tasks.length > 0 ? (
                  <>
                    <div className="date-views" role="group" aria-label="Filter tasks by date">
                      {dateViews.map((view) => (
                        <button
                          key={view.id}
                          type="button"
                          className={`date-view-btn${dateView === view.id ? " active" : ""}`}
                          aria-pressed={dateView === view.id}
                          onClick={() => setDateView(view.id)}
                        >
                          <view.icon size={14} />
                          {view.label}
                        </button>
                      ))}
                    </div>
                    <div className="filters">
                      <div className="field">
                        <label htmlFor="search">
                          <Search size={14} />
                          Search
                        </label>
                        <input
                          id="search"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Search tasks ( / )"
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="status-filter">Status</label>
                        <select
                          id="status-filter"
                          value={statusFilter}
                          onChange={(e) => setStatusFilter(e.target.value as TaskStatus | "")}
                        >
                          <option value="">All</option>
                          <option value="todo">To do</option>
                          <option value="in_progress">In progress</option>
                          <option value="done">Done</option>
                        </select>
                      </div>
                      <div className="field">
                        <label htmlFor="priority-filter">Priority</label>
                        <select
                          id="priority-filter"
                          value={priorityFilter}
                          onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | "")}
                        >
                          <option value="">All</option>
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                        </select>
                      </div>
                      <div className="field">
                        <label htmlFor="sort-order">
                          <ArrowUpDown size={14} />
                          Sort by
                        </label>
                        <select
                          id="sort-order"
                          value={sortOrder}
                          onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                        >
                          <option value="priority">Priority</option>
                          <option value="dueDate">Due date</option>
                          <option value="newest">Newest first</option>
                        </select>
                      </div>
                    </div>
                  </>
                ) : null}

                <div className="list-actions">
                  {doneCount > 0 ? (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={handleClearCompleted}
                    >
                      <Eraser size={15} />
                      {confirmingClear ? "Click again to clear" : `Clear completed (${doneCount})`}
                    </button>
                  ) : null}
                  <button type="button" className="btn btn-ghost" onClick={handleShowTrash}>
                    <Trash2 size={15} />
                    Trash
                  </button>
                </div>

                {error ? (
                  <p role="alert" className="error">
                    {error}
                  </p>
                ) : null}
                {loading ? (
                  <p>Loading tasks…</p>
                ) : (
                  <TaskList
                    tasks={visibleTasks}
                    hasTasks={tasks.length > 0}
                    onToggleDone={handleToggleDone}
                    onStatusChange={handleStatusChange}
                    onDelete={handleDelete}
                    onEdit={handleEdit}
                    onAddSubtask={handleAddSubtask}
                    onLoadExamples={handleLoadExamples}
                    onClearFilters={handleClearFilters}
                    onFocus={handleStartFocus}
                    focusCounts={focusCounts}
                  />
                )}
              </section>
            )}

            {doneCount > 0 ? (
              <section className="card">
                <h2>Completed</h2>
                <CompletedView
                  tasks={tasks.filter((t) => t.status === "done")}
                  onToggleDone={handleToggleDone}
                  onDelete={handleDelete}
                />
              </section>
            ) : null}
          </>
        )}
      </main>
      <footer
        className={
          focusTask
            ? `app-footer app-footer-focus-open${focusExpanded ? " app-footer-focus-expanded" : ""}`
            : "app-footer"
        }
      >
        <p>{APP_NAME} — React, Node &amp; PostgreSQL. Your tasks are private to your account.</p>
        {auth ? (
          <p className="shortcuts-hint">
            Shortcuts: <kbd>N</kbd> new task · <kbd>/</kbd> search · <kbd>D</kbd> dark mode ·{" "}
            <kbd>F</kbd> focus next task · <kbd>Esc</kbd> cancel editing
          </p>
        ) : null}
      </footer>
      {auth && focusTask ? (
        <FocusTimer
          task={focusTask}
          baseTitle={baseTitle}
          expanded={focusExpanded}
          onToggleExpanded={() => setFocusExpanded((v) => !v)}
          onClose={() => setFocusTask(null)}
          onMarkDone={handleFocusMarkDone}
          onSessionRecorded={handleFocusSessionRecorded}
        />
      ) : null}
      {auth && undo ? (
        <div className="undo-toast" role="status">
          <Undo2 size={15} aria-hidden="true" />
          <span>{undo.label}</span>
          <button type="button" className="btn btn-primary btn-small" onClick={handleUndo}>
            Undo
          </button>
        </div>
      ) : null}
    </>
  );
}
