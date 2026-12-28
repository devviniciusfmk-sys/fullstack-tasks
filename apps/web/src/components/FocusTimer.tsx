import {
  Check,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  clampCustomMinutes,
  createFocusSession,
  FOCUS_PRESETS,
  type FocusPresetId,
  type FocusSessionState,
  focusPhaseLabel,
  focusProgress,
  formatCountdown,
  readFocusMuted,
  recordFocusSession,
  resolveDurations,
  saveFocusMuted,
  tickFocus,
} from "../focusTimer";
import type { Task } from "../types";
import { FocusMusic } from "./FocusMusic";

interface FocusTimerProps {
  task: Task;
  /** Page title to restore when the timer closes, e.g. "(3) NextUp". */
  baseTitle: string;
  /** On phones the timer is a slim bar until expanded to the full panel. */
  expanded: boolean;
  onToggleExpanded: () => void;
  onClose: () => void;
  onMarkDone: (taskId: number) => void;
  onSessionRecorded: (taskId: number, count: number) => void;
}

/** Three short beeps through the Web Audio API — no audio files needed. */
function playBeep(muted: boolean): void {
  if (muted) return;
  try {
    const AudioContextClass =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const now = context.currentTime;
    [0, 0.25, 0.5].forEach((offset) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.2, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.2);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(now + offset);
      oscillator.stop(now + offset + 0.22);
    });
    window.setTimeout(() => void context.close(), 1200);
  } catch {
    // Audio unavailable (or blocked): the visual state still says it all.
  }
}

const RING_RADIUS = 26;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function FocusTimer({
  task,
  baseTitle,
  expanded,
  onToggleExpanded,
  onClose,
  onMarkDone,
  onSessionRecorded,
}: FocusTimerProps) {
  const [presetId, setPresetId] = useState<FocusPresetId>("classic");
  const [customMinutes, setCustomMinutes] = useState(25);
  const [muted, setMuted] = useState(() => readFocusMuted());
  const [session, setSession] = useState<FocusSessionState>(() => {
    const { focusMinutes, breakMinutes } = resolveDurations("classic", 25);
    return createFocusSession(task.id, task.title, focusMinutes, breakMinutes);
  });
  const [announcement, setAnnouncement] = useState("");

  // Tick once a second while running.
  useEffect(() => {
    if (session.status !== "running") return;
    const timer = window.setInterval(() => {
      setSession((current) => tickFocus(current));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [session.status]);

  // Phase changes: beep, record a finished focus session, announce it.
  // The ref keeps the previous state so the effect only fires on change.
  const previousRef = useRef(session);
  useEffect(() => {
    const previous = previousRef.current;
    previousRef.current = session;
    if (previous.phase === "focus" && session.phase === "break") {
      playBeep(muted);
      const count = recordFocusSession(task.id);
      onSessionRecorded(task.id, count);
      setAnnouncement(`Focus session done — take a ${session.breakMinutes} minute break.`);
    } else if (previous.phase === "break" && session.status === "done") {
      playBeep(muted);
      setAnnouncement("Break over — nice work.");
    }
  }, [session, muted, task.id, onSessionRecorded]);

  // Show the countdown in the browser tab while the timer runs, and
  // restore the normal title when it closes.
  useEffect(() => {
    document.title =
      session.status === "running" || session.status === "paused"
        ? `${formatCountdown(session.remainingSeconds)} · ${task.title}`
        : baseTitle;
  }, [session.status, session.remainingSeconds, task.title, baseTitle]);
  useEffect(() => {
    return () => {
      document.title = baseTitle;
    };
  }, [baseTitle]);

  function handlePresetChange(id: FocusPresetId): void {
    setPresetId(id);
    const { focusMinutes, breakMinutes } = resolveDurations(id, customMinutes);
    setSession(createFocusSession(task.id, task.title, focusMinutes, breakMinutes));
    setAnnouncement("");
  }

  function handleCustomChange(value: string): void {
    const minutes = clampCustomMinutes(Number(value));
    setCustomMinutes(minutes);
    setPresetId("custom");
    setSession(createFocusSession(task.id, task.title, minutes, 5));
    setAnnouncement("");
  }

  function handleStart(): void {
    setSession((current) => ({ ...current, status: "running" }));
  }

  function handlePause(): void {
    setSession((current) => ({ ...current, status: "paused" }));
  }

  function handleReset(): void {
    setSession((current) =>
      createFocusSession(task.id, task.title, current.focusMinutes, current.breakMinutes),
    );
    setAnnouncement("");
  }

  function handleStartAnother(): void {
    setSession((current) =>
      createFocusSession(task.id, task.title, current.focusMinutes, current.breakMinutes),
    );
    setAnnouncement("");
  }

  function handleMuteToggle(): void {
    setMuted((current) => {
      saveFocusMuted(!current);
      return !current;
    });
  }

  const progress = focusProgress(session);
  const isBreak = session.phase === "break" && session.status !== "done";
  const isDone = session.status === "done";
  const canChangeDuration = session.status === "idle";

  return (
    <section
      className={`focus-timer${expanded ? " focus-expanded" : ""}`}
      aria-label={`Focus timer for ${task.title}`}
    >
      {/* Polite announcements for phase changes only — the countdown
          itself updates every second and is deliberately not a live
          region, so screen readers are not interrupted constantly. */}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {/* Slim bar, shown on phones until the full panel is opened:
          time, task name, pause, expand. */}
      <div className="focus-slimbar">
        <span
          className="focus-countdown-inline"
          role="timer"
          aria-label={`${focusPhaseLabel(session)}: ${formatCountdown(session.remainingSeconds)} remaining for ${task.title}`}
        >
          {formatCountdown(session.remainingSeconds)}
        </span>
        <p className="focus-task-title">{task.title}</p>
        {session.status === "running" ? (
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={handlePause}
            aria-label="Pause focus timer"
          >
            <Pause size={15} />
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={handleStart}
            aria-label="Start focus timer"
          >
            <Play size={15} />
          </button>
        )}
        <button
          type="button"
          className="btn btn-ghost btn-small"
          onClick={onToggleExpanded}
          aria-label="Open the full focus timer"
          aria-expanded={expanded}
        >
          <ChevronUp size={15} />
        </button>
      </div>

      <div className="focus-timer-main">
        <div
          className="focus-ring"
          role="timer"
          aria-label={`${focusPhaseLabel(session)}: ${formatCountdown(session.remainingSeconds)} remaining for ${task.title}`}
        >
          <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r={RING_RADIUS} className="focus-ring-track" />
            <circle
              cx="32"
              cy="32"
              r={RING_RADIUS}
              className="focus-ring-progress"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={RING_CIRCUMFERENCE * (1 - progress)}
            />
          </svg>
          <span className="focus-countdown" aria-hidden="true">
            {formatCountdown(session.remainingSeconds)}
          </span>
        </div>

        <div className="focus-timer-info">
          <p className="focus-phase">
            {isDone
              ? "Break over — nice work."
              : isBreak
                ? `Focus session done — take a ${session.breakMinutes} minute break`
                : `${focusPhaseLabel(session)} · ${session.focusMinutes} min`}
          </p>
          <p className="focus-task-title">{task.title}</p>
          {canChangeDuration ? (
            <div className="focus-durations" role="group" aria-label="Focus duration">
              {FOCUS_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`focus-duration-btn${presetId === preset.id ? " active" : ""}`}
                  aria-pressed={presetId === preset.id}
                  onClick={() => handlePresetChange(preset.id)}
                >
                  {preset.label}
                </button>
              ))}
              <label className="focus-custom">
                <span>Custom</span>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={customMinutes}
                  onChange={(e) => handleCustomChange(e.target.value)}
                  aria-label="Custom focus length in minutes"
                />
                <span>min</span>
              </label>
            </div>
          ) : null}
        </div>
      </div>

      <div className="focus-timer-actions">
        {session.status === "idle" ? (
          <button type="button" className="btn btn-primary" onClick={handleStart}>
            <Play size={15} />
            Start focus
          </button>
        ) : null}
        {session.status === "running" ? (
          <button type="button" className="btn btn-primary" onClick={handlePause}>
            <Pause size={15} />
            Pause
          </button>
        ) : null}
        {session.status === "paused" ? (
          <button type="button" className="btn btn-primary" onClick={handleStart}>
            <Play size={15} />
            Resume
          </button>
        ) : null}
        {session.status !== "idle" && !isDone ? (
          <button type="button" className="btn btn-secondary" onClick={handleReset}>
            <RotateCcw size={15} />
            Reset
          </button>
        ) : null}
        {isDone ? (
          <button type="button" className="btn btn-primary" onClick={handleStartAnother}>
            <RotateCcw size={15} />
            Start another focus
          </button>
        ) : null}
        {(isBreak || isDone) && task.status !== "done" ? (
          <button type="button" className="btn btn-secondary" onClick={() => onMarkDone(task.id)}>
            <Check size={15} />
            Mark task done
          </button>
        ) : null}
        <button
          type="button"
          className="btn btn-ghost"
          onClick={handleMuteToggle}
          aria-pressed={muted}
          aria-label={muted ? "Unmute timer sound" : "Mute timer sound"}
        >
          {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          <span>{muted ? "Sound off" : "Sound on"}</span>
        </button>
        <button
          type="button"
          className="btn btn-ghost focus-expand-btn"
          onClick={onToggleExpanded}
          aria-label="Show less"
          aria-expanded={expanded}
        >
          <ChevronDown size={15} />
          Show less
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={onClose}
          aria-label="Close focus timer"
        >
          <X size={15} />
          Close
        </button>
      </div>

      <FocusMusic />
    </section>
  );
}
