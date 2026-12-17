import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Task } from "../types";
import { TrashView } from "./TrashView";

function task(overrides: Partial<Task> = {}): Task {
  return {
    id: 1,
    title: "Water the plants",
    description: null,
    status: "todo",
    priority: "low",
    dueDate: null,
    dueTime: null,
    repeat: "none",
    parentId: null,
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T10:00:00.000Z",
    completedAt: null,
    deletedAt: "2026-12-10T11:00:00.000Z",
    area: null,
    ...overrides,
  };
}

describe("TrashView", () => {
  it("shows an empty state when there is nothing in the trash", () => {
    render(
      <TrashView
        tasks={[]}
        onRestore={vi.fn()}
        onPurge={vi.fn()}
        onEmptyTrash={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    expect(screen.getByText(/Trash is empty/)).toBeInTheDocument();
  });

  it("restores a trashed task and deletes one forever after confirming", () => {
    const onRestore = vi.fn();
    const onPurge = vi.fn();
    const onBack = vi.fn();
    render(
      <TrashView
        tasks={[
          task(),
          task({
            id: 2,
            title: "Book the dentist appointment",
            deletedAt: "2026-12-10T12:00:00.000Z",
          }),
        ]}
        onRestore={onRestore}
        onPurge={onPurge}
        onEmptyTrash={vi.fn()}
        onBack={onBack}
      />,
    );

    fireEvent.click(screen.getAllByText("Restore")[0]);
    expect(onRestore).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }));

    // "Delete forever" is a two-step confirm, like everywhere else.
    const deleteButtons = screen.getAllByLabelText(/Delete .* forever/);
    fireEvent.click(deleteButtons[1]);
    expect(screen.getByText(/Delete\?/)).toBeInTheDocument();
    fireEvent.click(screen.getByText(/Delete\?/));
    expect(onPurge).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }));

    fireEvent.click(screen.getByText(/Back to tasks/));
    expect(onBack).toHaveBeenCalled();
  });
});
