import { Flame } from "lucide-react";
import { useState } from "react";
import type { ProductivityStats } from "../types";

/** Short label for a "YYYY-MM-DD" date, e.g. "Dec 8". */
function shortDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  if (!year || !month || !day) return date;
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Top of the y-axis: the smallest "nice" number that covers the max, so
 * the axis only ever shows whole numbers and never tops out at 1.
 */
export function axisTop(max: number): number {
  if (max <= 2) return 2;
  if (max <= 5) return 5;
  if (max <= 10) return 10;
  return Math.ceil(max / 5) * 5;
}

interface ProductivityChartProps {
  stats: ProductivityStats | null;
}

/**
 * "Last 14 days" bar chart, hand-rolled divs (no chart library): one bar
 * per day, height by completions, today highlighted. No number sits on
 * the bars — tapping a bar shows its value in the caption line, hovering
 * shows the native tooltip. Zero days are a thin baseline, not a bar.
 * The streak sits next to the title. Empty state until the first task
 * is completed.
 */
export function ProductivityChart({ stats }: ProductivityChartProps) {
  const [selected, setSelected] = useState<string | null>(null);
  if (!stats) return null;
  const max = Math.max(0, ...stats.days.map((d) => d.completed));
  const top = axisTop(max);
  const mid = Math.round(top / 2);
  const first = stats.days[0];
  const last = stats.days[stats.days.length - 1];
  const selectedDay = selected ? stats.days.find((d) => d.date === selected) : undefined;

  return (
    <section className="panel productivity-chart" aria-label="Productivity, last 14 days">
      <div className="productivity-header">
        <h2 className="panel-label">Last 14 days</h2>
        {stats.streak > 0 ? (
          <span className="streak-badge">
            <Flame className="i i-xs" aria-hidden="true" />
            <span>{`${stats.streak}-day streak`}</span>
          </span>
        ) : null}
      </div>
      {stats.totalCompleted === 0 ? (
        <p className="productivity-empty">
          Complete a task to start your chart — finished tasks show up here day by day.
        </p>
      ) : (
        <>
          <div className="chart-body">
            <div className="chart-y-axis" aria-hidden="true">
              <span>{top}</span>
              <span>{mid}</span>
              <span>0</span>
            </div>
            <div className="chart-bars">
              {stats.days.map((day, index) => {
                const isToday = index === stats.days.length - 1;
                const isSelected = selected === day.date;
                return (
                  <button
                    key={day.date}
                    type="button"
                    className="chart-bar-col"
                    onClick={() => setSelected(isSelected ? null : day.date)}
                    aria-label={`${shortDate(day.date)}: ${day.completed} completed`}
                    title={`${shortDate(day.date)}: ${day.completed} completed`}
                  >
                    <div
                      className={`chart-bar${isToday ? " chart-bar-today" : ""}${day.completed === 0 ? " chart-bar-zero" : ""}${isSelected ? " chart-bar-selected" : ""}`}
                      style={
                        day.completed === 0
                          ? undefined
                          : { height: `${Math.max(12, (day.completed / top) * 100)}%` }
                      }
                    />
                  </button>
                );
              })}
            </div>
            <div className="chart-dates" aria-hidden="true">
              {stats.days.map((day, index) => {
                const isToday = index === stats.days.length - 1;
                return (
                  <span key={day.date} className={isToday ? "chart-date-today" : undefined}>
                    {isToday ? "Today" : ""}
                  </span>
                );
              })}
            </div>
          </div>
          <p className="chart-axis" aria-live="polite">
            {selectedDay
              ? `${shortDate(selectedDay.date)}: ${selectedDay.completed} completed`
              : `${first ? shortDate(first.date) : ""} — ${last ? shortDate(last.date) : ""} · ${stats.totalCompleted} completed in the last 14 days`}
          </p>
        </>
      )}
    </section>
  );
}
