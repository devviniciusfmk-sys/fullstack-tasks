import { describe, expect, it } from "vitest";
import {
  addDays,
  buildDaySeries,
  computeStreak,
  lastNDays,
  localDateInTimeZone,
} from "./productivity.js";
import { MemoryTaskStore } from "./store.js";
import { MemoryUserStore } from "./users.js";

describe("productivity helpers", () => {
  it("builds the last N days ending today, oldest first", () => {
    expect(lastNDays(3, "2026-12-10")).toEqual(["2026-12-08", "2026-12-09", "2026-12-10"]);
    expect(lastNDays(1, "2026-12-10")).toEqual(["2026-12-10"]);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-12-10", -1)).toBe("2026-12-09");
  });

  it("counts a streak back from today", () => {
    expect(computeStreak(["2026-12-10", "2026-12-09", "2026-12-08"], "2026-12-10")).toBe(3);
    expect(computeStreak(["2026-12-09", "2026-12-08"], "2026-12-10")).toBe(2);
    expect(computeStreak(["2026-12-10"], "2026-12-10")).toBe(1);
    expect(computeStreak([], "2026-12-10")).toBe(0);
    // A gap breaks the streak: only the run ending today counts.
    expect(computeStreak(["2026-12-10", "2026-12-08", "2026-12-07"], "2026-12-10")).toBe(1);
  });

  it("fills missing days with zeros", () => {
    const counts = new Map([["2026-12-10", 2]]);
    expect(buildDaySeries(counts, 3, "2026-12-10")).toEqual([
      { date: "2026-12-08", completed: 0 },
      { date: "2026-12-09", completed: 0 },
      { date: "2026-12-10", completed: 2 },
    ]);
  });
});

describe("task store productivity stats", () => {
  it("counts completions per day and the streak", async () => {
    const tasks = new MemoryTaskStore();
    const users = new MemoryUserStore();
    const user = await users.create("ana@example.com", "hash");
    // Two done today, one done yesterday (via a second completion), one still open.
    await tasks.create(user.id, { title: "Done today 1", status: "done" });
    await tasks.create(user.id, { title: "Done today 2", status: "done" });
    const open = await tasks.create(user.id, { title: "Still open" });
    await tasks.update(user.id, open.id, { status: "done" });
    await tasks.create(user.id, { title: "Never done" });

    const stats = await tasks.stats(user.id, 14);
    expect(stats.days).toHaveLength(14);
    const today = new Date().toISOString().slice(0, 10);
    const todayCount = stats.days.find((d) => d.date === today);
    expect(todayCount?.completed).toBe(3);
    expect(stats.streak).toBe(1);
    expect(stats.totalCompleted).toBe(3);
  });

  it("buckets completions by the client's local date, not UTC", async () => {
    // 01:00 UTC is still the previous evening in Sao Paulo.
    expect(localDateInTimeZone("2026-12-11T01:00:00.000Z", "America/Sao_Paulo")).toBe("2026-12-10");
    expect(localDateInTimeZone("2026-12-11T01:00:00.000Z", "UTC")).toBe("2026-12-11");

    const tasks = new MemoryTaskStore();
    const users = new MemoryUserStore();
    const user = await users.create("ana@example.com", "hash");
    await tasks.create(user.id, { title: "Done late", status: "done" });
    const localToday = localDateInTimeZone(new Date().toISOString(), "America/Sao_Paulo");
    const stats = await tasks.stats(user.id, 14, {
      today: localToday,
      timeZone: "America/Sao_Paulo",
    });
    expect(stats.days[stats.days.length - 1].date).toBe(localToday);
    expect(stats.days.find((d) => d.date === localToday)?.completed).toBe(1);
    expect(stats.streak).toBe(1);
  });

  it("clears completedAt when a task leaves done, and the stats follow", async () => {
    const tasks = new MemoryTaskStore();
    const users = new MemoryUserStore();
    const user = await users.create("ana@example.com", "hash");
    const task = await tasks.create(user.id, { title: "Finish me" });
    expect(task.completedAt).toBeNull();

    const done = await tasks.update(user.id, task.id, { status: "done" });
    expect(done?.completedAt).not.toBeNull();

    const undone = await tasks.update(user.id, task.id, { status: "todo" });
    expect(undone?.completedAt).toBeNull();

    const stats = await tasks.stats(user.id, 14);
    expect(stats.totalCompleted).toBe(0);
    expect(stats.streak).toBe(0);
  });
});
