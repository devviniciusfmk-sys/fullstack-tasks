import { dateAfter, todayString } from "../dueDates";

const QUICK_DATES = [
  { label: "Today", days: 0 },
  { label: "Tomorrow", days: 1 },
  { label: "Next week", days: 7 },
];

interface DueDateChipsProps {
  /** Current due date value ("YYYY-MM-DD" or ""). */
  value: string;
  onChange: (dueDate: string) => void;
}

/** One-tap due dates — Today / Tomorrow / Next week — next to a date input. */
export function DueDateChips({ value, onChange }: DueDateChipsProps) {
  const today = todayString();
  return (
    <div className="due-chips" role="group" aria-label="Quick due dates">
      {QUICK_DATES.map((chip) => {
        const date = dateAfter(chip.days, today);
        return (
          <button
            key={chip.label}
            type="button"
            className="chip"
            aria-pressed={value === date}
            onClick={() => onChange(date)}
          >
            {chip.label}
          </button>
        );
      })}
    </div>
  );
}
