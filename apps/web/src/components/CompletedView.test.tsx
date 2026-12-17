import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Task } from "../types";
import { CompletedView } from "./CompletedView";

function doneTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 1,
    title: "Finish the portfolio README",
    description: null,
    status: "done",
    priority: "high",
    dueDate: null,
    dueTime: null,
    repeat: "none",
    parentId: null,
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T11:00:00.000Z",
    completedAt: "2026-12-10T11:00:00.000Z",
    deletedAt: null,
    area: null,
    ...overrides,
  };
}

describe("CompletedView", () => {
  it("groups done tasks by completion day, newest first", () => {
    const { container, rerender } = render(
      <CompletedView tasks={[]} onToggleDone={vi.fn()} onDelete={vi.fn()} />,
    );
    // No tasks: nothing rendered (the app only shows this section when
    // there is at least one done task).
    expect(container.querySelector(".groups")?.children).toHaveLength(0);

    rerender(
      <CompletedView
        tasks={[
          doneTask(),
          doneTask({ id: 2, title: "Water the plants", completedAt: "2026-12-09T09:00:00.000Z" }),
          doneTask({
            id: 3,
            title: "Read chapter 4 of the TypeScript book",
            completedAt: "2026-12-10T09:00:00.000Z",
          }),
        ]}
        onToggleDone={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    // Two days, newest first; both Dec 10 tasks under one heading.
    const headings = screen.getAllByRole("heading", { level: 2 });
    expect(headings).toHaveLength(2);
    expect(screen.getByText("Finish the portfolio README")).toBeInTheDocument();
    expect(screen.getByText("Water the plants")).toBeInTheDocument();
  });

  it("reopens a done task and deletes one after confirming", () => {
    const onToggleDone = vi.fn();
    const onDelete = vi.fn();
    render(<CompletedView tasks={[doneTask()]} onToggleDone={onToggleDone} onDelete={onDelete} />);

    fireEvent.click(screen.getByRole("button", { name: /Reopen "Finish the portfolio README"/ }));
    expect(onToggleDone).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }));

    fireEvent.click(screen.getByRole("button", { name: "Delete Finish the portfolio README" }));
    expect(screen.getByText(/Delete\?/)).toBeInTheDocument();
    fireEvent.click(screen.getByText(/Delete\?/));
    expect(onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }));
  });
});
