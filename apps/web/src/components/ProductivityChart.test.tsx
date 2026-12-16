import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ProductivityStats } from "../types";
import { axisTop, ProductivityChart } from "./ProductivityChart";

function stats(overrides: Partial<ProductivityStats> = {}): ProductivityStats {
  return {
    days: Array.from({ length: 14 }, (_, i) => ({
      date: `2026-11-${String(27 + i).padStart(2, "0")}`,
      completed: i === 13 ? 2 : i === 12 ? 1 : 0,
    })),
    streak: 2,
    totalCompleted: 3,
    ...overrides,
  };
}

describe("ProductivityChart", () => {
  it("shows the streak and the 14-day total", () => {
    render(<ProductivityChart stats={stats()} />);
    expect(screen.getByText("Last 14 days")).toBeInTheDocument();
    expect(screen.getByText("2-day streak")).toBeInTheDocument();
    expect(screen.getByText(/3 completed in the last 14 days/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Dec 10: 2 completed/ })).toBeInTheDocument();
    expect(screen.getByText("Today")).toBeInTheDocument();
  });

  it("shows an empty state until the first task is completed", () => {
    render(
      <ProductivityChart
        stats={stats({
          days: Array.from({ length: 14 }, (_, i) => ({ date: `2026-11-${27 + i}`, completed: 0 })),
          streak: 0,
          totalCompleted: 0,
        })}
      />,
    );
    expect(screen.getByText(/Complete a task to start your chart/)).toBeInTheDocument();
    expect(screen.queryByText(/-day streak/)).not.toBeInTheDocument();
  });

  it("renders nothing when there are no stats yet", () => {
    const { container } = render(<ProductivityChart stats={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows no numbers on the bars; tapping one shows its value, zero days are baselines", () => {
    const { container } = render(<ProductivityChart stats={stats()} />);
    // 12 of the 14 days are zero: thin baselines, not gray bars.
    expect(container.querySelectorAll(".chart-bar-zero")).toHaveLength(12);
    expect(container.querySelector(".chart-bar-value")).toBeNull();
    // Tap today (2 completed): the caption line shows the value.
    fireEvent.click(screen.getByRole("button", { name: /Dec 10: 2 completed/ }));
    expect(screen.getByText("Dec 10: 2 completed")).toBeInTheDocument();
    // Tap again: back to the range + total caption.
    fireEvent.click(screen.getByRole("button", { name: /Dec 10: 2 completed/ }));
    expect(screen.getByText(/3 completed in the last 14 days/)).toBeInTheDocument();
  });

  it("keeps the axis top a whole number of at least 2", () => {
    expect(axisTop(0)).toBe(2);
    expect(axisTop(1)).toBe(2);
    expect(axisTop(3)).toBe(5);
    expect(axisTop(7)).toBe(10);
    expect(axisTop(12)).toBe(15);
  });
});
