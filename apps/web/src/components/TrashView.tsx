import { ArrowLeft, Trash2, Undo2 } from "lucide-react";
import { formatDueDate } from "../dueDates";
import type { Task } from "../types";
import { PRIORITY_LABELS } from "../types";
import { DeleteButton } from "./DeleteButton";

interface TrashViewProps {
  tasks: Task[];
  onRestore: (task: Task) => void;
  onPurge: (task: Task) => void;
  onEmptyTrash: () => void;
  onBack: () => void;
}

/**
 * The trash: deleted tasks, newest first, each with Restore and
 * "Delete forever". Deleting forever is a two-step confirm (see
 * DeleteButton) — there is no undo after that. "Empty trash" deletes
 * everything in the trash for good.
 */
export function TrashView({ tasks, onRestore, onPurge, onEmptyTrash, onBack }: TrashViewProps) {
  return (
    <div className="trash-view">
      <div className="trash-header">
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          <ArrowLeft size={15} />
          Back to tasks
        </button>
        {tasks.length > 0 ? (
          <button type="button" className="btn btn-secondary" onClick={onEmptyTrash}>
            <Trash2 size={15} />
            Empty trash
          </button>
        ) : null}
      </div>
      {tasks.length === 0 ? (
        <p className="empty-state">
          {" "}
          Trash is empty. Deleted tasks show up here until you restore or delete them forever.
        </p>
      ) : (
        <ul className="task-list">
          {tasks.map((task) => (
            <li key={task.id} className={`task-card priority-${task.priority}`}>
              <strong className={task.status === "done" ? "done" : undefined}>{task.title}</strong>
              <div className="task-meta">
                <span className={`pill pill-${task.priority}`}>
                  {PRIORITY_LABELS[task.priority]} priority
                </span>
                {task.deletedAt ? (
                  <span className="due-label">
                    Deleted {formatDueDate(task.deletedAt.slice(0, 10))}
                  </span>
                ) : null}
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={() => onRestore(task)}
                >
                  <Undo2 size={14} />
                  Restore
                </button>
                <DeleteButton label={`${task.title} forever`} onDelete={() => onPurge(task)} />
              </div>
              {task.description ? <p className="task-description">{task.description}</p> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
