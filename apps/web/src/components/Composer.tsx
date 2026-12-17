import { CalendarDays, Camera, Clock, Mic, Plus, Repeat, Tag } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";
import { suggestArea } from "../areas";
import { dateAfter, todayString } from "../dueDates";
import { useSpeech } from "../hooks/useSpeech";
import type { NewTaskInput } from "../hooks/useTasks";
import { AREA_LABELS, AREAS, type RepeatRule, type TaskArea, type TaskPriority } from "../types";
import { parseSpokenTask } from "../voiceTask";

const PRIORITIES: TaskPriority[] = ["low", "medium", "high"];
const PRIORITY_NAMES: Record<TaskPriority, string> = { low: "Low", medium: "Medium", high: "High" };
const QUICK_DATES = [
  { label: "Today", days: 0 },
  { label: "Tomorrow", days: 1 },
];
const REPEAT_CYCLE: RepeatRule[] = ["none", "daily", "weekly", "monthly"];
const REPEAT_NAMES: Record<RepeatRule, string> = {
  none: "Repeat",
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
};

interface ComposerProps {
  /** Resolves to true when the task was saved; on false the draft stays. */
  onCreate: (input: NewTaskInput) => Promise<boolean>;
  /** Due date the composer starts with, e.g. today in the Today view. */
  defaultDueDate?: string | null;
  /** Opens "Tasks from a photo". Left out when the server has no vision key. */
  onPhoto?: () => void;
  /** Server speech to text, used only where the browser has no speech engine. */
  onTranscribe?: (clip: Blob) => Promise<string>;
}

/**
 * Quick add: type a title and press Enter. Priority, due date and repeat
 * are one click each, as chips under the title, so adding a task never
 * needs a form with five fields.
 */
export function Composer({
  onCreate,
  defaultDueDate = null,
  onPhoto,
  onTranscribe,
}: ComposerProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [dueDate, setDueDate] = useState<string | null>(defaultDueDate);
  const [dueTime, setDueTime] = useState<string | null>(null);
  // A time belongs to its day: taking the date away drops the time too, so
  // it cannot come back silently when another day is picked.
  function changeDueDate(date: string | null): void {
    setDueDate(date);
    if (date === null) setDueTime(null);
  }
  const [repeat, setRepeat] = useState<RepeatRule>("none");
  const [area, setArea] = useState<TaskArea | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const today = todayString();
  const titleRef = useRef<HTMLInputElement>(null);

  // Voice: the sentence fills the draft, and the user checks it and presses
  // Enter. Nothing is saved without that look, because speech can mishear.
  const speech = useSpeech((text) => {
    const spoken = parseSpokenTask(text);
    setTitle(spoken.title);
    if (spoken.priority) setPriority(spoken.priority);
    if (spoken.dueDate) setDueDate(spoken.dueDate);
    if (spoken.dueTime) setDueTime(spoken.dueTime);
    if (spoken.repeat) setRepeat(spoken.repeat);
    setOpen(true);
    titleRef.current?.focus();
  }, onTranscribe);

  // A suggestion only: shown while no area is picked, saved only when tapped.
  const suggested = area === null && !speech.listening ? suggestArea(title) : null;

  async function handleSubmit(event: FormEvent): Promise<void> {
    event.preventDefault();
    // While the mic listens the field shows the spoken words, not the draft,
    // so saving now would save something the user cannot see.
    if (title.trim() === "" || busy || speech.listening) return;
    setBusy(true);
    try {
      const saved = await onCreate({
        title: title.trim(),
        description: description.trim(),
        priority,
        dueDate,
        dueTime: dueDate ? dueTime : null,
        repeat,
        area,
      });
      // Keep what the user typed when the server said no: the error banner
      // explains why, and pressing Enter again retries.
      if (!saved) return;
      setTitle("");
      setDescription("");
      setPriority("medium");
      setDueDate(defaultDueDate);
      setDueTime(null);
      setRepeat("none");
      setArea(null);
      // On phones the composer folds to one line when it loses focus. Fold
      // it now, so it does not shrink under the user's next tap on the list.
      if (window.matchMedia?.("(max-width: 760px)").matches) {
        (document.activeElement as HTMLElement | null)?.blur();
      }
    } finally {
      setBusy(false);
    }
  }

  function nextRepeat(): void {
    const index = REPEAT_CYCLE.indexOf(repeat);
    setRepeat(REPEAT_CYCLE[(index + 1) % REPEAT_CYCLE.length]);
  }

  return (
    <form
      className={`composer${open ? " open" : ""}`}
      onSubmit={handleSubmit}
      onFocus={() => setOpen(true)}
      aria-label="Add a task"
    >
      <div className="composer-row">
        <Plus className="i" aria-hidden="true" />
        <label htmlFor="new-title" className="sr-only">
          Task title
        </label>
        <input
          id="new-title"
          ref={titleRef}
          className="composer-title"
          value={speech.listening ? speech.interim : title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={
            speech.listening
              ? "Listening… say the task, a day and a priority"
              : "Add a task — press Enter to save"
          }
          maxLength={200}
          autoComplete="off"
          readOnly={speech.listening}
        />
        {speech.supported ? (
          <button
            type="button"
            className={`icon-btn mic${speech.listening ? " is-listening" : ""}`}
            aria-pressed={speech.listening}
            aria-label={speech.listening ? "Stop listening" : "Add a task by voice"}
            aria-describedby={speech.recordMode ? "voice-note" : undefined}
            title="Add by voice"
            onClick={speech.listening ? speech.stop : speech.start}
          >
            <Mic className="i ia-pop" aria-hidden="true" />
          </button>
        ) : null}
        {onPhoto ? (
          <button
            type="button"
            className="icon-btn"
            aria-label="Add tasks from a photo"
            title="Add from a photo"
            onClick={onPhoto}
          >
            <Camera className="i ia-pop" aria-hidden="true" />
          </button>
        ) : null}
        <kbd title="Shortcut: N">N</kbd>
      </div>
      {speech.recordMode ? (
        // Said before the first tap, not after: in this browser the voice
        // leaves the device.
        <p id="voice-note" className="composer-voice-note">
          Voice here records up to 15 seconds and sends it to Groq, a speech service, to turn it
          into text. Nothing is kept.
        </p>
      ) : null}
      {speech.error ? (
        <p role="status" className="composer-voice-error">
          {speech.error}
        </p>
      ) : null}
      <div className="composer-desc">
        <label htmlFor="new-description" className="sr-only">
          Notes
        </label>
        <input
          id="new-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Notes (optional)"
          maxLength={2000}
          autoComplete="off"
        />
      </div>
      <div className="composer-opts">
        <fieldset className="seg">
          <legend className="sr-only">Priority</legend>
          {PRIORITIES.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={priority === p}
              onClick={() => setPriority(p)}
            >
              <span className={`dot dot-${p}`} aria-hidden="true" />
              {PRIORITY_NAMES[p]}
            </button>
          ))}
        </fieldset>
        {QUICK_DATES.map((chip) => {
          const date = dateAfter(chip.days, today);
          const on = dueDate === date;
          return (
            <button
              key={chip.label}
              type="button"
              className="chip"
              aria-pressed={on}
              onClick={() => changeDueDate(on ? null : date)}
            >
              {chip.label}
            </button>
          );
        })}
        <label className="chip chip-date" title="Pick a date">
          <CalendarDays className="i i-sm ia-flip" aria-hidden="true" />
          <span className="sr-only">Due date</span>
          <input
            type="date"
            value={dueDate ?? ""}
            onChange={(e) => changeDueDate(e.target.value || null)}
            onClick={(e) => e.currentTarget.showPicker?.()}
          />
        </label>
        {dueDate ? (
          <label className="chip chip-time" title="Pick a time">
            <Clock className="i i-sm" aria-hidden="true" />
            <span className="sr-only">Time</span>
            <input
              type="time"
              value={dueTime ?? ""}
              onChange={(e) => setDueTime(e.target.value || null)}
              onClick={(e) => e.currentTarget.showPicker?.()}
            />
          </label>
        ) : null}
        <button
          type="button"
          className="chip"
          aria-pressed={repeat !== "none"}
          onClick={nextRepeat}
          title="Click to change how it repeats"
        >
          <Repeat className="i i-sm ia-spin" aria-hidden="true" />
          {REPEAT_NAMES[repeat]}
        </button>
        <label className="chip chip-area" title="Area">
          <Tag className="i i-sm" aria-hidden="true" />
          <span className="sr-only">Area</span>
          <select
            value={area ?? ""}
            onChange={(e) => setArea((e.target.value || null) as TaskArea | null)}
          >
            <option value="">No area</option>
            {AREAS.map((a) => (
              <option key={a} value={a}>
                {AREA_LABELS[a]}
              </option>
            ))}
          </select>
        </label>
        {suggested ? (
          <button
            type="button"
            className="chip chip-suggest"
            onClick={() => {
              setArea(suggested);
              // The chip goes away once used; keep focus in the form, or
              // the composer folds on phones.
              titleRef.current?.focus();
            }}
            aria-label={`Use the suggested area: ${AREA_LABELS[suggested]}`}
          >
            {AREA_LABELS[suggested]}?
          </button>
        ) : null}
        <span className="spacer" />
        <button
          type="submit"
          className="btn btn-primary"
          disabled={title.trim() === "" || busy || speech.listening}
        >
          Add task
        </button>
      </div>
    </form>
  );
}
