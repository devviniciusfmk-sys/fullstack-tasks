import { Camera, ImageUp, X } from "lucide-react";
import { type ChangeEvent, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { readPhoto, type TaskDraft } from "../api";
import { formatDueDate, formatDueTime } from "../dueDates";
import type { NewTaskInput } from "../hooks/useTasks";
import { photoToDataUrl } from "../photo";
import { AREA_LABELS, AREAS, PRIORITY_LABELS, type TaskArea } from "../types";

interface PhotoImportProps {
  onCreate: (input: NewTaskInput) => Promise<boolean>;
  onClose: () => void;
}

interface Row extends TaskDraft {
  keep: boolean;
  /** What the model suggested, marked in the area menu. */
  suggestedArea: TaskArea | null;
}

type Stage = "pick" | "reading" | "review";

/**
 * Photo → tasks. The user picks or takes a photo (an appointment card, a
 * flyer, a note), the API asks a vision model for drafts, and the user
 * checks and edits them before anything is saved. Models misread, so the
 * review step is the whole point.
 */
export function PhotoImport({ onCreate, onClose }: PhotoImportProps) {
  const [stage, setStage] = useState<Stage>("pick");
  const [preview, setPreview] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    dialogRef.current?.focus();
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  async function handleFile(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    setStage("reading");
    try {
      const image = await photoToDataUrl(file);
      setPreview(image);
      const drafts = await readPhoto(image);
      // Nothing starts ticked: the photo's text steered the model, so each
      // draft is added only after the user has read it and chosen it.
      setRows(drafts.map((d) => ({ ...d, keep: false, suggestedArea: d.area })));
      setStage("review");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read the photo.");
      setStage("pick");
    }
  }

  function update(index: number, patch: Partial<Row>): void {
    setRows((list) => list.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  const chosen = rows.filter((r) => r.keep && r.title.trim());

  async function handleAdd(): Promise<void> {
    setSaving(true);
    let failed = 0;
    for (const row of chosen) {
      const ok = await onCreate({
        title: row.title.trim(),
        description: row.notes ?? "",
        priority: row.priority,
        dueDate: row.dueDate,
        dueTime: row.dueTime,
        repeat: "none",
        area: row.area,
      });
      if (!ok) failed++;
    }
    setSaving(false);
    if (failed === 0) onClose();
    else setError(`${failed} task(s) could not be added. Try again.`);
  }

  return createPortal(
    <div className="palette-backdrop">
      <button
        type="button"
        className="palette-scrim"
        tabIndex={-1}
        aria-label="Close"
        onClick={onClose}
      />
      <div
        className="palette agent-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="photo-dialog-title"
        tabIndex={-1}
        ref={dialogRef}
      >
        <header className="agent-head">
          <Camera className="i" aria-hidden="true" />
          <h2 id="photo-dialog-title">Tasks from a photo</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <X className="i" />
          </button>
        </header>
        <div className="agent-body">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            tabIndex={-1}
            aria-label="Photo"
            onChange={handleFile}
          />

          {stage === "pick" ? (
            <>
              <p className="agent-lead">
                Take a photo of an appointment card, a bill, a flyer or a note. NextUp suggests the
                tasks it sees, and you choose which to add.
              </p>
              <p className="agent-warn">
                Your photo is sent to OpenRouter, an AI service, to read it. NextUp does not keep
                the photo.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => fileRef.current?.click()}
              >
                <ImageUp className="i i-sm" />
                Choose or take a photo
              </button>
            </>
          ) : null}

          {stage === "reading" ? (
            <p className="agent-lead" role="status">
              Reading the photo… this can take up to half a minute.
            </p>
          ) : null}

          {stage === "review" ? (
            <div className="photo-review">
              {preview ? <img className="photo-thumb" src={preview} alt="What you sent" /> : null}
              <p className="agent-empty">
                {rows.length === 0
                  ? "No tasks found in this photo."
                  : "Read each suggestion and tick the ones to add."}
              </p>
              {rows.length === 0 ? null : (
                <ul className="photo-drafts" aria-label="Suggested tasks">
                  {rows.map((row, i) => (
                    <li key={i}>
                      <input
                        type="checkbox"
                        checked={row.keep}
                        onChange={(e) => update(i, { keep: e.target.checked })}
                        aria-label={`Add "${row.title}"`}
                      />
                      <div className="photo-draft-text">
                        <input
                          className="input"
                          value={row.title}
                          maxLength={200}
                          onChange={(e) => update(i, { title: e.target.value })}
                          aria-label={`Title of suggestion ${i + 1}`}
                        />
                        <select
                          className="input photo-draft-area"
                          value={row.area ?? ""}
                          onChange={(e) =>
                            update(i, { area: (e.target.value || null) as TaskArea | null })
                          }
                          aria-label={`Area of suggestion ${i + 1}`}
                        >
                          <option value="">No area</option>
                          {AREAS.map((a) => (
                            <option key={a} value={a}>
                              {`${AREA_LABELS[a]}${a === row.suggestedArea ? " (suggested)" : ""}`}
                            </option>
                          ))}
                        </select>
                        <small>
                          {[
                            row.dueDate ? formatDueDate(row.dueDate) : "No date",
                            row.dueTime ? ` ${formatDueTime(row.dueTime)}` : "",
                            ` · ${PRIORITY_LABELS[row.priority]} priority`,
                            row.notes ? ` · ${row.notes}` : "",
                          ].join("")}
                        </small>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <div className="agent-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={saving || chosen.length === 0}
                  onClick={handleAdd}
                >
                  <span>{`Add ${chosen.length} ${chosen.length === 1 ? "task" : "tasks"}`}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => fileRef.current?.click()}
                >
                  Another photo
                </button>
              </div>
            </div>
          ) : null}

          {error ? (
            <p role="alert" className="error">
              {error}
            </p>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
