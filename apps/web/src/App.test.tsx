import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { StatsBar } from "./components/StatsBar";
import { TaskList } from "./components/TaskList";
import { computeStats } from "./stats";
import type { Task } from "./types";
import { groupTasks } from "./views";

function yesterday(): string {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return date.toISOString().slice(0, 10);
}

const tasks: Task[] = [
  {
    id: 1,
    title: "Learn React",
    description: "Go through the official tutorial.",
    status: "todo",
    priority: "high",
    dueDate: yesterday(),
    dueTime: null,
    parentId: null,
    repeat: "none",
    createdAt: "2026-12-10T00:00:00.000Z",
    updatedAt: "2026-12-10T00:00:00.000Z",
    completedAt: null,
    deletedAt: null,
    area: null,
  },
  {
    id: 2,
    title: "Ship v1",
    description: null,
    status: "done",
    priority: "medium",
    dueDate: null,
    dueTime: null,
    parentId: null,
    repeat: "none",
    createdAt: "2026-12-10T00:00:00.000Z",
    updatedAt: "2026-12-10T00:00:00.000Z",
    completedAt: null,
    deletedAt: null,
    area: null,
  },
  {
    id: 3,
    title: "Read the docs",
    description: null,
    status: "todo",
    priority: "low",
    dueDate: null,
    dueTime: null,
    parentId: 1,
    repeat: "none",
    createdAt: "2026-12-10T00:00:00.000Z",
    updatedAt: "2026-12-10T00:00:00.000Z",
    completedAt: null,
    deletedAt: null,
    area: null,
  },
];

function renderList(list: Task[] = tasks, focusCounts: Record<number, number> = {}) {
  const handlers = {
    onToggleDone: vi.fn(),
    onStatusChange: vi.fn(),
    onDelete: vi.fn(),
    onEdit: vi.fn(),
    onAddSubtask: vi.fn(),
    onFocus: vi.fn(),
    focusCounts,
  };
  // "all" view: groups the open top-level tasks; done ones go in a Done group here
  // so the tests can still click them.
  const groups = [
    ...groupTasks(list, "all", "2026-12-16", "priority"),
    {
      id: "done",
      title: "Done",
      tasks: list.filter((t) => t.status === "done" && t.parentId === null),
    },
  ];
  render(<TaskList groups={groups} allTasks={list} {...handlers} />);
  return handlers;
}

describe("TaskList", () => {
  it("shows each task with its priority and status", () => {
    renderList();
    expect(screen.getByText("Learn React")).toBeInTheDocument();
    expect(screen.getByText("Ship v1")).toBeInTheDocument();
    expect(screen.getByText(/High priority/)).toBeInTheDocument();
    expect(screen.getByText("Go through the official tutorial.")).toBeInTheDocument();
  });

  it("calls onToggleDone when the checkbox is clicked", () => {
    const { onToggleDone } = renderList();
    const checkboxes = screen.getAllByRole("checkbox");
    fireEvent.click(checkboxes[0]);
    expect(onToggleDone).toHaveBeenCalledWith(tasks[0]);
  });

  it("flags an overdue task and shows its due label", () => {
    renderList();
    expect(screen.getByText("Overdue by 1 day")).toBeInTheDocument();
  });

  it("nests subtasks under their parent with a progress count", () => {
    renderList();
    expect(screen.getByText("Read the docs")).toBeInTheDocument();
    expect(screen.getByText("0 of 1 subtasks done")).toBeInTheDocument();
  });

  it("opens the edit form and saves the new title", () => {
    const { onEdit } = renderList();
    fireEvent.click(screen.getByRole("button", { name: "Edit Learn React" }));
    const titleInput = screen.getByLabelText("Title") as HTMLInputElement;
    fireEvent.change(titleInput, { target: { value: "Learn React well" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onEdit).toHaveBeenCalledWith(
      tasks[0],
      expect.objectContaining({ title: "Learn React well" }),
    );
  });

  it("cancels editing with Escape", () => {
    const { onEdit } = renderList();
    fireEvent.click(screen.getByRole("button", { name: "Edit Learn React" }));
    fireEvent.keyDown(screen.getByLabelText("Title"), { key: "Escape" });
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
    expect(onEdit).not.toHaveBeenCalled();
  });

  it("adds a subtask from the parent card", () => {
    const { onAddSubtask } = renderList();
    fireEvent.click(screen.getByRole("button", { name: "Add a subtask to Learn React" }));
    const input = screen.getByLabelText("Subtask for Learn React") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "Watch the intro video" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(onAddSubtask).toHaveBeenCalledWith(tasks[0], "Watch the intro video");
  });

  it("asks before deleting: one click asks, the second deletes", () => {
    const { onDelete } = renderList();
    fireEvent.click(screen.getByRole("button", { name: "Delete Learn React" }));
    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Confirm delete Learn React" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirm delete Learn React" }));
    expect(onDelete).toHaveBeenCalledWith(tasks[0]);
  });

  it("starts a focus session from the task card and shows its count", () => {
    const { onFocus } = renderList(tasks, { 1: 2 });
    fireEvent.click(screen.getByRole("button", { name: "Focus on Learn React" }));
    expect(onFocus).toHaveBeenCalledWith(tasks[0]);
    expect(screen.getByText("2 focus sessions")).toBeInTheDocument();
    // Done tasks have no Focus button.
    expect(screen.queryByRole("button", { name: "Focus on Ship v1" })).not.toBeInTheDocument();
  });

  it("fills the due date from a quick chip in the edit form", () => {
    renderList();
    fireEvent.click(screen.getByRole("button", { name: "Edit Learn React" }));
    fireEvent.click(screen.getByRole("button", { name: "Tomorrow" }));
    const dateInput = screen.getByLabelText("Due date") as HTMLInputElement;
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    expect(dateInput.value).toBe(tomorrow.toISOString().slice(0, 10));
  });

  it("drops the time when the date is cleared in the edit form", () => {
    const { onEdit } = renderList();
    fireEvent.click(screen.getByRole("button", { name: "Edit Learn React" }));
    fireEvent.change(screen.getByLabelText("Time"), { target: { value: "14:30" } });
    fireEvent.change(screen.getByLabelText("Due date"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Tomorrow" }));
    expect(screen.getByLabelText("Time")).toHaveValue("");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onEdit).toHaveBeenCalledWith(tasks[0], expect.objectContaining({ dueTime: null }));
  });
});

describe("StatsBar", () => {
  it("shows totals and the completion percent once, on the progress bar", () => {
    render(<StatsBar stats={computeStats(tasks, "2026-12-10")} />);
    // The numbers appear once in the row; the percent lives on the bar only.
    expect(screen.getByText("to do")).toBeInTheDocument();
    expect(screen.getByText("overdue")).toBeInTheDocument();
    expect(screen.queryByText(/% done/)).not.toBeInTheDocument();
    expect(screen.getByLabelText("33% of tasks done")).toBeInTheDocument();
  });
});
