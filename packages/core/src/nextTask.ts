export type TaskPriority = "low" | "medium" | "high";
export type TaskStatus = "todo" | "in_progress" | "done";

/** The fields the rule looks at. The web app's Task and the API's JSON both fit. */
export interface RankedTask {
  status: TaskStatus;
  priority: TaskPriority;
  createdAt: string;
}

// Picks the next task to work on. This is a simple rule, not AI.
// Only unfinished tasks are candidates. The rule is:
// 1. Highest priority first (high = 3, medium = 2, low = 1).
// 2. At the same priority, a task already in progress beats one not started.
// 3. Then the oldest task first, so nothing waits forever.

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

const PRIORITY_WORD: Record<TaskPriority, string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};

export interface NextTask<T extends RankedTask = RankedTask> {
  task: T;
  reason: string;
}

export function pickNextTask<T extends RankedTask>(tasks: T[]): NextTask<T> | null {
  const candidates = tasks.filter((task) => task.status !== "done");
  if (candidates.length === 0) {
    return null;
  }

  const sorted = [...candidates].sort((a, b) => {
    const byPriority = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
    if (byPriority !== 0) return byPriority;
    // Finish what you started: in progress beats todo at the same priority.
    if (a.status === "in_progress" && b.status !== "in_progress") return -1;
    if (b.status === "in_progress" && a.status !== "in_progress") return 1;
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });

  const winner = sorted[0];
  const samePriority = candidates.filter((task) => task.priority === winner.priority);

  // Each branch says what actually decided it, and each one can happen:
  // - in progress: finish what you started.
  // - more than one unfinished task at the winner's priority: the winner is
  //   the oldest of that group, so both priority and age decided it.
  // - the winner is alone at its priority: priority alone decided it.
  let reason: string;
  if (winner.status === "in_progress") {
    reason = "Already in progress, finish it first";
  } else if (samePriority.length > 1) {
    reason = `${PRIORITY_WORD[winner.priority]} priority and the oldest unfinished task`;
  } else {
    reason = "Highest priority unfinished task";
  }

  return { task: winner, reason };
}
