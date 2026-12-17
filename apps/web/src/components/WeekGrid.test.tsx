import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { dateAfter, todayString } from "../dueDates";
import type { Task } from "../types";
import { WeekGrid } from "./WeekGrid";

const today = todayString();

function task(id: number, overrides: Partial<Task> = {}): Task {
  return {
    id,
    title: `Task ${id}`,
    description: null,
    status: "todo",
    priority: "medium",
    dueDate: null,
    dueTime: null,
    parentId: null,
    repeat: "none",
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T10:00:00.000Z",
    completedAt: null,
    deletedAt: null,
    area: null,
    ...overrides,
  };
}

describe("WeekGrid", () => {
  it("shows tasks in their day, finishes one and pages a week", () => {
    const onToggleDone = vi.fn();
    const onShowOverdue = vi.fn();
    const dentist = task(1, { title: "Dentist", dueDate: today, area: "health" });
    const later = task(2, { title: "Renew passport", dueDate: dateAfter(9, today) });
    render(
      <WeekGrid
        tasks={[dentist, later]}
        today={today}
        overdueCount={2}
        onToggleDone={onToggleDone}
        onShowOverdue={onShowOverdue}
      />,
    );
    const todayCol = screen.getByRole("listitem", { name: /today: 1 task$/ });
    expect(within(todayCol).getByText("Dentist")).toBeInTheDocument();
    expect(within(todayCol).getByText("Health")).toBeInTheDocument();
    expect(screen.queryByText("Renew passport")).toBeNull();

    fireEvent.click(screen.getByRole("checkbox", { name: 'Mark "Dentist" as done' }));
    expect(onToggleDone).toHaveBeenCalledWith(dentist);
    fireEvent.click(screen.getByRole("button", { name: "2 overdue" }));
    expect(onShowOverdue).toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Next week" }));
    expect(screen.getByText("Renew passport")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "2 overdue" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Back to today" }));
    expect(screen.getByText("Dentist")).toBeInTheDocument();
  });

  it("keeps keyboard focus in the grid and announces the week", () => {
    const one = task(1, { title: "First", dueDate: today, priority: "high" });
    const two = task(2, { title: "Second", dueDate: today });
    const { rerender } = render(
      <WeekGrid
        tasks={[one, two]}
        today={today}
        overdueCount={0}
        onToggleDone={vi.fn()}
        onShowOverdue={vi.fn()}
      />,
    );
    // The range is a live status, so the new week is read out.
    const range = screen.getByRole("status");
    fireEvent.click(screen.getByRole("button", { name: "Next week" }));
    expect(range.textContent).not.toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Back to today" }));
    expect(document.activeElement).toBe(screen.getByRole("status"));

    // Finishing a task moves focus to the next one in that day.
    fireEvent.click(screen.getByRole("checkbox", { name: 'Mark "First" as done' }));
    rerender(
      <WeekGrid
        tasks={[{ ...one, status: "done" }, two]}
        today={today}
        overdueCount={0}
        onToggleDone={vi.fn()}
        onShowOverdue={vi.fn()}
      />,
    );
    expect(document.activeElement).toBe(
      screen.getByRole("checkbox", { name: 'Mark "Second" as done' }),
    );
  });
});
