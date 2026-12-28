import {
  Calendar,
  ListChecks,
  ListPlus,
  Pause,
  Pencil,
  Play,
  Repeat,
  Tag,
  Timer,
} from "lucide-react";
import { type FormEvent, type KeyboardEvent, useState } from "react";
import { dueDateLabel, isDueToday, isOverdue } from "../dueDates";
import type { RepeatRule, Task, TaskArea, TaskStatus } from "../types";
import { AREA_LABELS, AREAS, PRIORITY_LABELS, REPEAT_LABELS } from "../types";
import type { TaskGroup } from "../views";
import { DeleteButton } from "./DeleteButton";
import { DueDateChips } from "./DueDateChips";

export interface TaskEditInput {
  title: string;
  description: string | null;
  dueDate: string | null;
  dueTime: string | null;
  repeat: RepeatRule;
  area: TaskArea | null;
}

export interface TaskActions {
  onToggleDone: (task: Task) => void;
  onStatusChange: (task: Task, status: TaskStatus) => void;
  onDelete: (task: Task) => void;
  onEdit: (task: Task, input: TaskEditInput) => void;
  onAddSubtask: (parent: Task, title: string) => void;
  onFocus: (task: Task) => void;
}

interface TaskListProps extends TaskActions {
  groups: TaskGroup[];
  /** Every loaded task, used to find each parent's subtasks. */
  allTasks: Task[];
  /** Completed focus sessions per task id, from localStorage. */
  focusCounts: Record<number, number>;
  /** Task to scroll to and highlight, e.g. picked in the command palette. */
  highlightId?: number | null;
}

function EditTaskForm({
  task,
  onSave,
  onCancel,
}: {
  task: Task;
  onSave: (input: TaskEditInput) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");
  const [dueDate, setDueDate] = useState(task.dueDate ?? "");
  const [dueTime, setDueTime] = useState(task.dueTime ?? "");
  // Clearing the date drops the time, so it does not return with a new day.
  function changeDueDate(date: string): void {
    setDueDate(date);
    if (date === "") setDueTime("");
  }
  const [repeat, setRepeat] = useState<RepeatRule>(task.repeat);
  const [area, setArea] = useState<TaskArea | null>(task.area);
  const [error, setError] = useState("");

  function handleSubmit(event: FormEvent): void {
    event.preventDefault();
    if (title.trim() === "") {
      setError("Please enter a title.");
      return;
    }
    onSave({
      title: title.trim(),
      description: description.trim() || null,
      dueDate: dueDate || null,
      // A time needs a day; clearing the date clears the time too.
      dueTime: (dueDate && dueTime) || null,
      repeat,
      area,
    });
  }

  function handleKeyDown(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.preventDefault();
      onCancel();
    }
  }

  return (
    <form onSubmit={handleSubmit} onKeyDown={handleKeyDown} className="edit-form">
      <div className="field">
        <label htmlFor={`edit-title-${task.id}`}>Title</label>
        <input
          className="input"
          id={`edit-title-${task.id}`}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={200}
          autoFocus
        />
      </div>
      <div className="field">
        <label htmlFor={`edit-description-${task.id}`}>Notes</label>
        <input
          className="input"
          id={`edit-description-${task.id}`}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={2000}
        />
      </div>
      <div className="edit-row">
        <div className="field">
          <label htmlFor={`edit-due-date-${task.id}`}>Due date</label>
          <input
            className="input"
            id={`edit-due-date-${task.id}`}
            type="date"
            value={dueDate}
            onChange={(e) => changeDueDate(e.target.value)}
          />
          <DueDateChips value={dueDate} onChange={changeDueDate} />
        </div>
        <div className="field field-time">
          <label htmlFor={`edit-due-time-${task.id}`}>Time</label>
          <input
            className="input"
            id={`edit-due-time-${task.id}`}
            type="time"
            value={dueDate ? dueTime : ""}
            disabled={!dueDate}
            onChange={(e) => setDueTime(e.target.value)}
          />
          {dueDate ? null : <p className="field-hint">Pick a date first.</p>}
        </div>
        <div className="field">
          <label htmlFor={`edit-repeat-${task.id}`}>Repeat</label>
          <select
            className="input"
            id={`edit-repeat-${task.id}`}
            value={repeat}
            onChange={(e) => setRepeat(e.target.value as RepeatRule)}
          >
            <option value="none">Does not repeat</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor={`edit-area-${task.id}`}>Area</label>
          <select
            className="input"
            id={`edit-area-${task.id}`}
            value={area ?? ""}
            onChange={(e) => setArea((e.target.value || null) as TaskArea | null)}
          >
            <option value="">No area</option>
            {AREAS.map((a) => (
              <option key={a} value={a}>
                {AREA_LABELS[a]}
              </option>
            ))}
          </select>
        </div>
      </div>
      {error ? (
        <p role="alert" className="error">
          {error}
        </p>
      ) : null}
      <div className="edit-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary">
          Save
        </button>
      </div>
    </form>
  );
}

function SubtaskForm({
  parent,
  onAdd,
  onClose,
}: {
  parent: Task;
  onAdd: (title: string) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState("");

  function handleSubmit(event: FormEvent): void {
    event.preventDefault();
    if (title.trim() === "") return;
    onAdd(title.trim());
    setTitle("");
  }

  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      className="subtask-form"
    >
      <label htmlFor={`subtask-${parent.id}`} className="sr-only">
        {`Subtask for ${parent.title}`}
      </label>
      <input
        className="input"
        id={`subtask-${parent.id}`}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Add a step and press Enter"
        maxLength={200}
        autoFocus
      />
      <button type="submit" className="btn btn-secondary">
        Add
      </button>
      <button type="button" className="btn btn-ghost" onClick={onClose}>
        Done
      </button>
    </form>
  );
}

interface RowProps extends TaskActions {
  task: Task;
  subtasks: Task[];
  focusCount: number;
  highlighted: boolean;
}

function TaskRow({ task, subtasks, focusCount, highlighted, ...actions }: RowProps) {
  const [editing, setEditing] = useState(false);
  const [addingSub, setAddingSub] = useState(false);
  const isSubtask = task.parentId !== null;
  const done = task.status === "done";
  const label = dueDateLabel(task);
  const tone = isOverdue(task) ? "overdue" : isDueToday(task) ? "today" : "";
  const subDone = subtasks.filter((s) => s.status === "done").length;

  if (editing) {
    return (
      <li className="task task-editing">
        <EditTaskForm
          task={task}
          onSave={(input) => {
            actions.onEdit(task, input);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      </li>
    );
  }

  return (
    <li
      id={`task-${task.id}`}
      className={`task${done ? " done" : ""}${highlighted ? " highlighted" : ""}`}
    >
      <input
        type="checkbox"
        className={`check p-${task.priority}`}
        checked={done}
        onChange={() => actions.onToggleDone(task)}
        aria-label={`Mark "${task.title}" as ${done ? "not done" : "done"}`}
      />
      <div className="task-body">
        <p className="task-title">
          {task.title}
          <span className="sr-only">, {PRIORITY_LABELS[task.priority]} priority</span>
        </p>
        {task.description ? <p className="task-desc">{task.description}</p> : null}
        {label || task.area || task.repeat !== "none" || subtasks.length > 0 || focusCount > 0 ? (
          <div className="meta">
            {label ? (
              <span className={tone}>
                <Calendar className="i i-xs" aria-hidden="true" />
                {label}
              </span>
            ) : null}
            {task.area ? (
              <span className={`area area-${task.area}`}>
                <Tag className="i i-xs" aria-hidden="true" />
                {AREA_LABELS[task.area]}
              </span>
            ) : null}
            {task.repeat !== "none" ? (
              <span>
                <Repeat className="i i-xs" aria-hidden="true" />
                {REPEAT_LABELS[task.repeat]}
              </span>
            ) : null}
            {subtasks.length > 0 ? (
              <span>
                <ListChecks className="i i-xs" aria-hidden="true" />
                <span>{`${subDone} of ${subtasks.length} subtasks done`}</span>
              </span>
            ) : null}
            {focusCount > 0 ? (
              <span>
                <Timer className="i i-xs" aria-hidden="true" />
                {focusCount} focus {focusCount === 1 ? "session" : "sessions"}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className="task-side">
        {task.status === "in_progress" ? <span className="status-tag">In progress</span> : null}
        <div className="task-actions">
          {!done && !isSubtask ? (
            <button
              type="button"
              className="icon-btn hide-sm"
              onClick={() =>
                actions.onStatusChange(task, task.status === "in_progress" ? "todo" : "in_progress")
              }
              aria-label={`${task.status === "in_progress" ? "Pause" : "Start"} ${task.title}`}
              title={task.status === "in_progress" ? "Move back to to do" : "Mark in progress"}
            >
              {task.status === "in_progress" ? (
                <Pause className="i ia-pop" />
              ) : (
                <Play className="i ia-nudge" />
              )}
            </button>
          ) : null}
          {!done ? (
            <button
              type="button"
              className="icon-btn hide-sm"
              onClick={() => actions.onFocus(task)}
              aria-label={`Focus on ${task.title}`}
              title="Focus timer"
            >
              <Timer className="i ia-spin" />
            </button>
          ) : null}
          {!isSubtask && !done ? (
            <button
              type="button"
              className="icon-btn"
              onClick={() => setAddingSub(true)}
              aria-label={`Add a subtask to ${task.title}`}
              title="Add subtask"
            >
              <ListPlus className="i ia-pop" />
            </button>
          ) : null}
          {!isSubtask && !done ? (
            <button
              type="button"
              className="icon-btn"
              onClick={() => setEditing(true)}
              aria-label={`Edit ${task.title}`}
              title="Edit"
            >
              <Pencil className="i ia-tilt" />
            </button>
          ) : null}
          <DeleteButton label={task.title} onDelete={() => actions.onDelete(task)} />
        </div>
      </div>
      {subtasks.length > 0 || addingSub ? (
        <div className="task-children">
          {subtasks.length > 0 ? (
            <ul className="subtasks">
              {subtasks.map((sub) => (
                <TaskRow
                  key={sub.id}
                  task={sub}
                  subtasks={[]}
                  focusCount={0}
                  highlighted={false}
                  {...actions}
                />
              ))}
            </ul>
          ) : null}
          {addingSub ? (
            <SubtaskForm
              parent={task}
              onAdd={(title) => actions.onAddSubtask(task, title)}
              onClose={() => setAddingSub(false)}
            />
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

export function TaskList({
  groups,
  allTasks,
  focusCounts,
  highlightId,
  ...actions
}: TaskListProps) {
  const childrenOf = new Map<number, Task[]>();
  for (const t of allTasks) {
    if (t.parentId !== null) {
      const list = childrenOf.get(t.parentId) ?? [];
      list.push(t);
      childrenOf.set(t.parentId, list);
    }
  }

  return (
    <div className="groups">
      {groups.map((group) => (
        <section key={group.id} className="group" aria-labelledby={`group-${group.id}`}>
          <h2 id={`group-${group.id}`} className={`group-head${group.tone ? " is-late" : ""}`}>
            {group.title} <span className="num">{group.tasks.length}</span>
          </h2>
          <ul className="tasks">
            {group.tasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                subtasks={childrenOf.get(task.id) ?? []}
                focusCount={focusCounts[task.id] ?? 0}
                highlighted={highlightId === task.id}
                {...actions}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
