import { CornerDownLeft, type LucideIcon, Plus, Search } from "lucide-react";
import { type KeyboardEvent, useEffect, useId, useMemo, useState } from "react";
import type { Task } from "../types";

export interface PaletteCommand {
  id: string;
  label: string;
  icon: LucideIcon;
  hint?: string;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  tasks: Task[];
  commands: PaletteCommand[];
  onCreate: (title: string) => void;
  onPickTask: (task: Task) => void;
}

interface Option {
  key: string;
  label: string;
  icon?: LucideIcon;
  hint?: string;
  section: "Create" | "Tasks" | "Commands";
  done?: boolean;
  run: () => void;
}

const MAX_TASKS = 6;

/**
 * ⌘K: one box to search tasks, run commands or add a task. Arrow keys move,
 * Enter runs, Escape closes. Built by hand on the ARIA combobox pattern
 * instead of pulling a library for ~150 lines.
 */
export function CommandPalette({
  open,
  onClose,
  tasks,
  commands,
  onCreate,
  onPickTask,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();

  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
    }
  }, [open]);

  const options = useMemo<Option[]>(() => {
    const q = query.trim().toLowerCase();
    const result: Option[] = [];
    if (q) {
      result.push({
        key: "create",
        label: `Add task “${query.trim()}”`,
        icon: Plus,
        section: "Create",
        run: () => onCreate(query.trim()),
      });
    }
    const matches = tasks
      .filter((t) => !q || t.title.toLowerCase().includes(q))
      .slice(0, q ? MAX_TASKS : 0);
    for (const task of matches) {
      result.push({
        key: `task-${task.id}`,
        label: task.title,
        section: "Tasks",
        done: task.status === "done",
        run: () => onPickTask(task),
      });
    }
    for (const command of commands) {
      if (!q || command.label.toLowerCase().includes(q)) {
        result.push({
          key: command.id,
          label: command.label,
          icon: command.icon,
          hint: command.hint,
          section: "Commands",
          run: command.run,
        });
      }
    }
    return result;
  }, [query, tasks, commands, onCreate, onPickTask]);

  if (!open) return null;

  function choose(option: Option | undefined): void {
    if (!option) return;
    onClose();
    option.run();
  }

  function handleKeyDown(event: KeyboardEvent): void {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => Math.min(i + 1, options.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(options[active]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  }

  let lastSection = "";
  return (
    <div className="palette-backdrop">
      <button
        type="button"
        className="palette-scrim"
        tabIndex={-1}
        aria-label="Close command menu"
        onClick={onClose}
      />
      <div className="palette" role="dialog" aria-modal="true" aria-label="Command menu">
        <div className="palette-input">
          <Search className="i" aria-hidden="true" />
          <input
            autoFocus
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={options[active] ? `${listId}-${active}` : undefined}
            aria-label="Search tasks or type a command"
            placeholder="Search tasks, run a command, or type a new task…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={handleKeyDown}
          />
          <kbd>Esc</kbd>
        </div>
        <div className="palette-list" id={listId} role="listbox" aria-label="Results">
          {options.length === 0 ? <p className="palette-empty">No matches.</p> : null}
          {options.map((option, index) => {
            const heading = option.section !== lastSection ? option.section : null;
            lastSection = option.section;
            const Icon = option.icon;
            return (
              <div key={option.key} role="presentation">
                {heading ? (
                  <p className="palette-section" role="presentation">
                    {heading}
                  </p>
                ) : null}
                <div
                  id={`${listId}-${index}`}
                  role="option"
                  tabIndex={-1}
                  aria-selected={index === active}
                  className="palette-option"
                  onMouseMove={() => setActive(index)}
                  onClick={() => choose(option)}
                  onKeyDown={() => undefined}
                >
                  {Icon ? (
                    <Icon className="i" aria-hidden="true" />
                  ) : (
                    <span className={`mini-check${option.done ? " on" : ""}`} aria-hidden="true" />
                  )}
                  <span className={`palette-label${option.done ? " done" : ""}`}>
                    {option.label}
                  </span>
                  {option.hint ? <kbd>{option.hint}</kbd> : null}
                  {index === active ? (
                    <CornerDownLeft className="i i-sm enter-hint" aria-hidden="true" />
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
