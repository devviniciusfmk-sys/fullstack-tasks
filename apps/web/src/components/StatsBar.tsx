import { ChartNoAxesColumn } from "lucide-react";
import type { TaskStats } from "../stats";

interface StatsBarProps {
  stats: TaskStats;
}

/** Progress panel: done out of total, the completion bar, and three counts. */
export function StatsBar({ stats }: StatsBarProps) {
  return (
    <section className="panel" aria-label="Task statistics">
      <p className="panel-label">
        <ChartNoAxesColumn className="i i-sm" aria-hidden="true" />
        Progress
      </p>
      <p className="progress-head">
        <span className="big num">{stats.done}</span>
        <span className="of">
          of <span className="num">{stats.total}</span> done
        </span>
      </p>
      <div
        className="bar"
        role="progressbar"
        aria-valuenow={stats.completionPct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${stats.completionPct}% of tasks done`}
      >
        <i style={{ width: `${stats.completionPct}%` }} />
      </div>
      <div className="stat-grid">
        <div className="stat">
          <b className="num">{stats.open}</b>
          <small>to do</small>
        </div>
        <div className="stat">
          <b className="num">{stats.dueToday}</b>
          <small>due today</small>
        </div>
        <div className={`stat${stats.overdue > 0 ? " is-late" : ""}`}>
          <b className="num">{stats.overdue}</b>
          <small>overdue</small>
        </div>
      </div>
    </section>
  );
}
