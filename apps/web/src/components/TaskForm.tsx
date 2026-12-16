import { Plus } from "lucide-react";
import { type FormEvent, useState } from "react";
import type { RepeatRule, TaskPriority } from "../types";
import { DueDateChips } from "./DueDateChips";

interface TaskFormProps {
  onCreate: (input: {
    title: string;
    description: string;
    priority: TaskPriority;
    dueDate: string | null;
    repeat: RepeatRule;
  }) => Promise<void>;
}

export function TaskForm({ onCreate }: TaskFormProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [dueDate, setDueDate] = useState("");
  const [repeat, setRepeat] = useState<RepeatRule>("none");
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (title.trim() === "") {
      setError("Please enter a title.");
      return;
    }
    setError("");
    await onCreate({
      title: title.trim(),
      description: description.trim(),
      priority,
      dueDate: dueDate || null,
      repeat,
    });
    setTitle("");
    setDescription("");
    setPriority("medium");
    setDueDate("");
    setRepeat("none");
  }

  return (
    <form onSubmit={handleSubmit} className="task-form">
      <div className="field">
        <label htmlFor="new-title">Title</label>
        <input
          id="new-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What needs doing?"
          maxLength={200}
        />
      </div>
      <div className="field">
        <label htmlFor="new-description">Description (optional)</label>
        <input
          id="new-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="A little more detail"
          maxLength={2000}
        />
      </div>
      <div className="form-row">
        <div className="field">
          <label htmlFor="new-priority">Priority</label>
          <select
            id="new-priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as TaskPriority)}
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="new-due-date">Due date (optional)</label>
          <input
            id="new-due-date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
          <DueDateChips value={dueDate} onChange={setDueDate} />
        </div>
        <div className="field">
          <label htmlFor="new-repeat">Repeat</label>
          <select
            id="new-repeat"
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
      <div className="form-actions">
        <button type="submit" className="btn btn-primary">
          <Plus size={16} />
          Add task
        </button>
      </div>
    </form>
  );
}
