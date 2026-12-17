import type { Config } from "./config.js";

export type TaskStatus = "todo" | "in_progress" | "done";
export type TaskPriority = "low" | "medium" | "high";

/** The task fields this server uses, as the API returns them. */
export interface Task {
  id: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  dueTime?: string | null;
  parentId: number | null;
  createdAt: string;
}

export interface NewTask {
  title: string;
  description?: string;
  priority?: TaskPriority;
  dueDate?: string;
  dueTime?: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** A small typed wrapper over the NextUp REST API. */
export class NextUpClient {
  constructor(private config: Config) {}

  listTasks(filters: { status?: TaskStatus; q?: string } = {}): Promise<Task[]> {
    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.q) params.set("q", filters.q);
    const query = params.size ? `?${params}` : "";
    return this.request<Task[]>("GET", `/api/tasks${query}`);
  }

  addTask(task: NewTask): Promise<Task> {
    return this.request<Task>("POST", "/api/tasks", task);
  }

  completeTask(id: number): Promise<Task> {
    return this.request<Task>("PATCH", `/api/tasks/${id}`, { status: "done" });
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${this.config.apiUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${this.config.token}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(this.config.requestTimeoutMs),
    });
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    if (!res.ok) {
      const reason = data?.error ?? `HTTP ${res.status}`;
      if (res.status === 401) {
        throw new ApiError(`NextUp refused the token: ${reason}`, 401);
      }
      throw new ApiError(reason, res.status);
    }
    return data as T;
  }
}
