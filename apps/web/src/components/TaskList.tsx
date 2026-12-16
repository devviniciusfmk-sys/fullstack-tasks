import {
  Calendar,
  Check,
  FilterX,
  ListChecks,
  Pencil,
  Plus,
  Repeat,
  Sparkles,
  Timer,
  X,
} from "lucide-react";
import { type FormEvent, type KeyboardEvent, useState } from "react";
import { dueDateLabel, isDueToday, isOverdue } from "../dueDates";
import type { RepeatRule, Task, TaskStatus } from "../types";
import { PRIORITY_LABELS, REPEAT_LABELS, STATUS_LABELS } from "../types";
import { DeleteButton } from "./DeleteButton";
import { DueDateChips } from "./DueDateChips";

export interface TaskEditInput {
  title: string;
  description: string | null;
  dueDate: string | null;
  repeat: RepeatRule;
}

interface TaskListProps {
  tasks: Task[];
  onToggleDone: (task: Task) => void;
  onStatusChange: (task: Task, status: TaskStatus) => void;
  onDelete: (task: Task) => void;
  onEdit: (task: Task, input: TaskEditInput) => void;
  onAddSubtask: (parent: Task, title: string) => void;
  onLoadExamples: () => void;
  onFocus: (task: Task) => void;
  /** Completed focus sessions per task id, from localStorage. */
  focusCounts: Record<number, number>;
  /** True when the account has tasks at all, even if none match the filters. */
  hasTasks: boolean;
  /** Resets search, status, priority and date view. */
  onClearFilters: () => void;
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
  const [repeat, setRepeat] = useState<RepeatRule>(task.repeat);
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
      repeat,
    });
  }

  function handleKeyDown(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.preventDefault();
      onCancel();
    }
  }

  return (
    <form onSubmit={handleSubmit} onKeyDown={handleKeyDown} className="task-edit-form">
      <div className="field">
        <label htmlFor={`edit-title-${task.id}`}>Title</label>
        <input
          id={`edit-title-${task.id}`}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={200}
          autoFocus
        />
      </div>
      <div className="field">
        <label htmlFor={`edit-description-${task.id}`}>Description</label>
        <input
          id={`edit-description-${task.id}`}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={2000}
        />
      </div>
      <div className="form-row">
        <div className="field">
          <label htmlFor={`edit-due-date-${task.id}`}>Due date</label>
          <input
            id={`edit-due-date-${task.id}`}
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
          <DueDateChips value={dueDate} onChange={setDueDate} />
        </div>
        <div className="field">
          <label htmlFor={`edit-repeat-${task.id}`}>Repeat</label>
          <select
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
      </div>
      {error ? (
        <p role="alert" className="error">
          {error}
        </p>
      ) : null}
      <div className="task-edit-actions">
        <button type="submit" className="btn btn-primary">
          <Check size={15} />
          Save
        </button>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          <X size={15} />
          Cancel
        </button>
      </div>
    </form>
  );
}

function SubtaskForm({ parent, onAdd }: { parent: Task; onAdd: (title: string) => void }) {
  const [title, setTitle] = useState("");
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button
        type="button"
        className="btn btn-subtask"
        onClick={() => setOpen(true)}
        aria-label={`Add a subtask to ${parent.title}`}
      >
        <Plus size={15} />
        Add subtask
      </button>
    );
  }

  function handleSubmit(event: FormEvent): void {
    event.preventDefault();
    if (title.trim() === "") return;
    onAdd(title.trim());
    setTitle("");
    setOpen(false);
  }

  return (
    <form onSubmit={handleSubmit} className="subtask-form">
      <label htmlFor={`subtask-${parent.id}`} className="sr-only">
        Subtask for {parent.title}
      </label>
      <input
        id={`subtask-${parent.id}`}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Add a step…"
        maxLength={200}
        autoFocus
      />
      <button type="submit" className="btn btn-primary btn-small">
        <Plus size={14} />
        Add
      </button>
      <button type="button" className="btn btn-secondary btn-small" onClick={() => setOpen(false)}>
        <X size={14} />
        Cancel
      </button>
    </form>
  );
}

export function TaskList({
  tasks,
  onToggleDone,
  onStatusChange,
  onDelete,
  onEdit,
  onAddSubtask,
  onLoadExamples,
  onFocus,
  focusCounts,
  hasTasks,
  onClearFilters,
}: TaskListProps) {
  const [editingId, setEditingId] = useState<number | null>(null);

  if (tasks.length === 0) {
    return (
      <div className="empty-state">
        <span className="empty-state-icon" aria-hidden="true">
          <Check size={28} color="#4f46e5" strokeWidth={2.2} />
        </span>
        {hasTasks ? (
          <>
            <p className="empty-state">No tasks match these filters.</p>
            <button type="button" className="btn btn-secondary" onClick={onClearFilters}>
              <FilterX size={15} />
              Clear filters
            </button>
          </>
        ) : (
          <>
            <p className="empty-state">Nothing to do. Add a task above.</p>
            <button type="button" className="btn btn-secondary" onClick={onLoadExamples}>
              <Sparkles size={15} />
              Load example tasks
            </button>
          </>
        )}
      </div>
    );
  }

  const parents = tasks.filter((t) => t.parentId === null);
  const childrenByParent = new Map<number, Task[]>();
  for (const t of tasks) {
    if (t.parentId !== null) {
      const list = childrenByParent.get(t.parentId) ?? [];
      list.push(t);
      childrenByParent.set(t.parentId, list);
    }
  }

  function renderTaskRow(task: Task, isSubtask: boolean) {
    const label = dueDateLabel(task);
    const overdue = isOverdue(task);
    const dueToday = isDueToday(task);
    const focusCount = focusCounts[task.id] ?? 0;
    return (
      <>
        <label className="task-title">
          <input
            type="checkbox"
            className={`task-checkbox checkbox-${task.priority}`}
            checked={task.status === "done"}
            onChange={() => onToggleDone(task)}
            aria-label={`Mark "${task.title}" as ${task.status === "done" ? "not done" : "done"}`}
          />{" "}
          <strong className={task.status === "done" ? "done" : undefined}>{task.title}</strong>
        </label>
        <div className="task-meta">
          <span className={`pill pill-${task.priority}`}>
            {PRIORITY_LABELS[task.priority]} priority
          </span>
          {label ? (
            <span className={`due-label${overdue ? " due-overdue" : dueToday ? " due-today" : ""}`}>
              <Calendar size={12} />
              {label}
            </span>
          ) : null}
          {task.repeat !== "none" ? (
            <span className="repeat-label">
              <Repeat size={12} />
              {REPEAT_LABELS[task.repeat]}
            </span>
          ) : null}
          {focusCount > 0 ? (
            <span className="focus-count">
              <Timer size={12} />
              {focusCount} focus {focusCount === 1 ? "session" : "sessions"}
            </span>
          ) : null}
          <select
            aria-label={`Status for ${task.title}`}
            value={task.status}
            onChange={(e) => onStatusChange(task, e.target.value as TaskStatus)}
          >
            {(Object.keys(STATUS_LABELS) as TaskStatus[]).map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
          <div className="task-actions">
            {task.status !== "done" ? (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => onFocus(task)}
                aria-label={`Focus on ${task.title}`}
              >
                <Timer size={15} />
                Focus
              </button>
            ) : null}
            {!isSubtask ? (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setEditingId(task.id)}
                aria-label={`Edit ${task.title}`}
              >
                <Pencil size={15} />
                Edit
              </button>
            ) : null}
            <DeleteButton label={task.title} onDelete={() => onDelete(task)} />
          </div>
        </div>
        {task.description ? <p className="task-description">{task.description}</p> : null}
      </>
    );
  }

  return (
    <ul className="task-list">
      {parents.map((task) => {
        const subtasks = childrenByParent.get(task.id) ?? [];
        const doneCount = subtasks.filter((s) => s.status === "done").length;
        const editing = editingId === task.id;
        return (
          <li key={task.id} className={`task-card priority-${task.priority}`}>
            {editing ? (
              <EditTaskForm
                task={task}
                onSave={(input) => {
                  onEdit(task, input);
                  setEditingId(null);
                }}
                onCancel={() => setEditingId(null)}
              />
            ) : (
              renderTaskRow(task, false)
            )}
            {subtasks.length > 0 ? (
              <p className="subtask-progress">
                <ListChecks size={14} />
                {doneCount} of {subtasks.length} subtasks done
              </p>
            ) : null}
            {subtasks.length > 0 ? (
              <ul className="subtask-list">
                {subtasks.map((sub) => (
                  <li key={sub.id} className="subtask-row">
                    {renderTaskRow(sub, true)}
                  </li>
                ))}
              </ul>
            ) : null}
            {!editing ? (
              <SubtaskForm parent={task} onAdd={(title) => onAddSubtask(task, title)} />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
