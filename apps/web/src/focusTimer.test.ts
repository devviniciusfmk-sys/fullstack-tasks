import { beforeEach, describe, expect, it } from "vitest";
import {
  clampCustomMinutes,
  createFocusSession,
  type FocusSessionState,
  focusPhaseLabel,
  focusProgress,
  formatCountdown,
  readFocusCounts,
  recordFocusSession,
  resolveDurations,
  tickFocus,
} from "./focusTimer";

function runningSession(overrides: Partial<FocusSessionState> = {}): FocusSessionState {
  return {
    taskId: 1,
    taskTitle: "Learn React",
    phase: "focus",
    status: "running",
    focusMinutes: 25,
    breakMinutes: 5,
    remainingSeconds: 1500,
    totalSeconds: 1500,
    ...overrides,
  };
}

describe("focus timer durations", () => {
  it("resolves the classic 25/5 and long 50/10 presets", () => {
    expect(resolveDurations("classic", 25)).toEqual({ focusMinutes: 25, breakMinutes: 5 });
    expect(resolveDurations("long", 25)).toEqual({ focusMinutes: 50, breakMinutes: 10 });
  });

  it("clamps custom minutes to 1–120 and falls back to 25 for garbage", () => {
    expect(resolveDurations("custom", 1)).toEqual({ focusMinutes: 1, breakMinutes: 5 });
    expect(resolveDurations("custom", 0)).toEqual({ focusMinutes: 1, breakMinutes: 5 });
    expect(resolveDurations("custom", 500)).toEqual({ focusMinutes: 120, breakMinutes: 5 });
    expect(clampCustomMinutes(Number.NaN)).toBe(25);
    expect(clampCustomMinutes(25.9)).toBe(25);
  });

  it("creates an idle session with the full countdown", () => {
    const session = createFocusSession(7, "Ship v1", 25, 5);
    expect(session.status).toBe("idle");
    expect(session.phase).toBe("focus");
    expect(session.remainingSeconds).toBe(1500);
    expect(session.totalSeconds).toBe(1500);
  });
});

describe("countdown formatting", () => {
  it("formats minutes and seconds as M:SS", () => {
    expect(formatCountdown(1500)).toBe("25:00");
    expect(formatCountdown(1499)).toBe("24:59");
    expect(formatCountdown(300)).toBe("5:00");
    expect(formatCountdown(7)).toBe("0:07");
    expect(formatCountdown(0)).toBe("0:00");
    expect(formatCountdown(-5)).toBe("0:00");
  });
});

describe("ticking", () => {
  it("counts down one second at a time and does not move when paused or idle", () => {
    expect(tickFocus(runningSession()).remainingSeconds).toBe(1499);
    expect(tickFocus(runningSession({ status: "paused" })).remainingSeconds).toBe(1500);
    expect(tickFocus(runningSession({ status: "idle" })).remainingSeconds).toBe(1500);
    expect(tickFocus(runningSession({ status: "done" })).remainingSeconds).toBe(1500);
  });

  it("switches to a running break when the focus phase ends", () => {
    const next = tickFocus(runningSession({ remainingSeconds: 1 }));
    expect(next.phase).toBe("break");
    expect(next.status).toBe("running");
    expect(next.remainingSeconds).toBe(300);
    expect(next.totalSeconds).toBe(300);
  });

  it("finishes the session when the break ends", () => {
    const next = tickFocus(
      runningSession({ phase: "break", remainingSeconds: 1, totalSeconds: 300 }),
    );
    expect(next.status).toBe("done");
    expect(next.remainingSeconds).toBe(0);
    expect(focusPhaseLabel(next)).toBe("Session complete");
  });

  it("reports progress as the elapsed fraction of the phase", () => {
    expect(focusProgress(runningSession({ remainingSeconds: 1500 }))).toBe(0);
    expect(focusProgress(runningSession({ remainingSeconds: 750 }))).toBe(0.5);
    expect(focusProgress(runningSession({ remainingSeconds: 0 }))).toBe(1);
    expect(focusPhaseLabel(runningSession())).toBe("Focusing");
    expect(focusPhaseLabel(runningSession({ phase: "break" }))).toBe("Break");
  });
});

describe("focus session counts in localStorage", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("starts empty, records sessions per task, and survives a reload", () => {
    expect(readFocusCounts()).toEqual({});
    expect(recordFocusSession(3)).toBe(1);
    expect(recordFocusSession(3)).toBe(2);
    expect(recordFocusSession(9)).toBe(1);
    expect(readFocusCounts()).toEqual({ 3: 2, 9: 1 });
  });

  it("ignores garbage stored under the key", () => {
    localStorage.setItem("fullstack-tasks-focus-sessions", "not json{");
    expect(readFocusCounts()).toEqual({});
    expect(recordFocusSession(1)).toBe(1);
  });
});
