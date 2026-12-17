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
          <ArrowLeft className="i i-sm ia-back" aria-hidden="true" />
          Back to tasks
        </button>
        {tasks.length > 0 ? (
          <button type="button" className="btn btn-secondary" onClick={onEmptyTrash}>
            <Trash2 className="i i-sm ia-shake" aria-hidden="true" />
            Empty trash
          </button>
        ) : null}
      </div>
      {tasks.length === 0 ? (
        <div className="empty">
          <p className="empty-title">Trash is empty</p>
          <p>Deleted tasks show up here until you restore or delete them forever.</p>
        </div>
      ) : (
        <ul className="tasks">
          {tasks.map((task) => (
            <li key={task.id} className="task">
              <span className={`check p-${task.priority}`} aria-hidden="true" />
              <div className="task-body">
                <p className="task-title">
                  {task.title}
                  <span className="sr-only">, {PRIORITY_LABELS[task.priority]} priority</span>
                </p>
                {task.deletedAt ? (
                  <div className="meta">
                    <span>Deleted {formatDueDate(task.deletedAt.slice(0, 10))}</span>
                  </div>
                ) : null}
              </div>
              <div className="task-side">
                <button type="button" className="btn btn-secondary" onClick={() => onRestore(task)}>
                  <Undo2 className="i i-sm ia-back" aria-hidden="true" />
                  Restore
                </button>
                <DeleteButton label={`${task.title} forever`} onDelete={() => onPurge(task)} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
