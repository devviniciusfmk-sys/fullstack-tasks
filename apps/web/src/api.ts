import { todayString } from "./dueDates";
import type {
  ProductivityStats,
  PublicUser,
  RepeatRule,
  Task,
  TaskArea,
  TaskPriority,
  TaskStatus,
} from "./types";

// In production the API runs on the same domain, under /api (see apps/web/api).
// In development it is the separate Express server on port 3001.
export const API_URL =
  (import.meta.env.VITE_API_URL as string | undefined) ??
  (import.meta.env.PROD ? "" : "http://localhost:3001");

const TOKEN_KEY = "fullstack-tasks-token";
const EMAIL_KEY = "fullstack-tasks-email";
const NAME_KEY = "fullstack-tasks-display-name";

export interface AuthResponse {
  token: string;
  user: PublicUser;
}

export interface SavedAuth {
  token: string;
  email: string;
  displayName: string | null;
}

export function readAuth(): SavedAuth | null {
  const token = localStorage.getItem(TOKEN_KEY);
  const email = localStorage.getItem(EMAIL_KEY);
  if (!token || !email) return null;
  return { token, email, displayName: localStorage.getItem(NAME_KEY) };
}

export function saveAuth(token: string, email: string, displayName: string | null): void {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(EMAIL_KEY, email);
  if (displayName) {
    localStorage.setItem(NAME_KEY, displayName);
  } else {
    localStorage.removeItem(NAME_KEY);
  }
}

export function clearAuth(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(EMAIL_KEY);
  localStorage.removeItem(NAME_KEY);
}

export interface TaskFilters {
  status?: TaskStatus | "";
  priority?: TaskPriority | "";
  q?: string;
}

/** Shown when the API does not answer at all (offline, or the free server is asleep). */
export const SERVER_UNREACHABLE =
  "Can't reach the NextUp server right now. Check your connection and try again in a moment.";

/** fetch, but a network failure becomes a sentence a person can act on. */
async function apiFetch(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch {
    throw new Error(SERVER_UNREACHABLE);
  }
}

async function handle<T>(res: Response): Promise<T> {
  // 502–504 come from the host, not from our API: same advice as no answer.
  if (res.status >= 502 && res.status <= 504) throw new Error(SERVER_UNREACHABLE);
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Request failed (${res.status}).`);
  }
  return (await res.json()) as T;
}

function authHeaders(): Record<string, string> {
  const token = readAuth()?.token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function postAuth(
  path: string,
  email: string,
  password: string,
  displayName?: string,
): Promise<AuthResponse> {
  const res = await apiFetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, displayName }),
  });
  return handle<AuthResponse>(res);
}

export function register(
  email: string,
  password: string,
  displayName?: string,
): Promise<AuthResponse> {
  return postAuth("/api/auth/register", email, password, displayName);
}

export function login(email: string, password: string): Promise<AuthResponse> {
  return postAuth("/api/auth/login", email, password);
}

/** The logged-in user's profile (display name + email). */
export async function fetchMe(): Promise<PublicUser> {
  const res = await apiFetch(`${API_URL}/api/auth/me`, { headers: authHeaders() });
  return handle<PublicUser>(res);
}

/** Saves a new display name (empty string clears it) and returns the profile. */
export async function updateDisplayName(displayName: string): Promise<PublicUser> {
  const res = await apiFetch(`${API_URL}/api/auth/me`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ displayName }),
  });
  return handle<PublicUser>(res);
}

/** Completions per day for the last 14 days, plus the streak. The client's
 *  local date and timezone go along, so the chart ends on the user's day,
 *  not the server's UTC day. */
export async function fetchTaskStats(): Promise<ProductivityStats> {
  const today = todayString();
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const params = new URLSearchParams({ days: "14", today, tz });
  const res = await apiFetch(`${API_URL}/api/tasks/stats?${params}`, { headers: authHeaders() });
  return handle<ProductivityStats>(res);
}

/** One click, no password: logs into the shared demo account (demo@fullstack-tasks.app). */
export async function enterDemo(): Promise<AuthResponse> {
  const res = await apiFetch(`${API_URL}/api/auth/demo`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ today: todayString() }),
  });
  return handle<AuthResponse>(res);
}

/** Loads the starter tasks into the logged-in account, only when the list is empty. */
export async function seedExampleTasks(): Promise<Task[]> {
  const res = await apiFetch(`${API_URL}/api/tasks/seed`, {
    method: "POST",
    headers: authHeaders(),
  });
  return handle<Task[]>(res);
}

export async function fetchTasks(filters: TaskFilters = {}): Promise<Task[]> {
  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.priority) params.set("priority", filters.priority);
  if (filters.q) params.set("q", filters.q);
  const query = params.toString();
  const res = await apiFetch(`${API_URL}/api/tasks${query ? `?${query}` : ""}`, {
    headers: authHeaders(),
  });
  return handle<Task[]>(res);
}

export async function createTask(input: {
  title: string;
  description?: string;
  status?: TaskStatus;
  priority: TaskPriority;
  dueDate?: string | null;
  dueTime?: string | null;
  parentId?: number | null;
  repeat?: RepeatRule;
  area?: TaskArea | null;
}): Promise<Task> {
  const res = await apiFetch(`${API_URL}/api/tasks`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(input),
  });
  return handle<Task>(res);
}

export async function updateTask(
  id: number,
  input: {
    status?: TaskStatus;
    title?: string;
    description?: string | null;
    priority?: TaskPriority;
    dueDate?: string | null;
    dueTime?: string | null;
    repeat?: RepeatRule;
    area?: TaskArea | null;
  },
): Promise<Task> {
  const res = await apiFetch(`${API_URL}/api/tasks/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(input),
  });
  return handle<Task>(res);
}

export async function deleteTask(id: number): Promise<void> {
  const res = await apiFetch(`${API_URL}/api/tasks/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!res.ok && res.status !== 204) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Request failed (${res.status}).`);
  }
}

/** Trashed tasks, newest first. */
export async function fetchTrash(): Promise<Task[]> {
  const res = await apiFetch(`${API_URL}/api/tasks/trash`, { headers: authHeaders() });
  return handle<Task[]>(res);
}

/** Brings a trashed task (and its subtasks) back to the list. */
export async function restoreTask(id: number): Promise<Task> {
  const res = await apiFetch(`${API_URL}/api/tasks/${id}/restore`, {
    method: "POST",
    headers: authHeaders(),
  });
  return handle<Task>(res);
}

/** Deletes a trashed task permanently. */
export async function purgeTask(id: number): Promise<void> {
  const res = await apiFetch(`${API_URL}/api/tasks/${id}/permanent`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!res.ok && res.status !== 204) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Request failed (${res.status}).`);
  }
}

/** A personal access token as the list shows it. The secret part is never listed. */
export interface AccessToken {
  id: number;
  name: string;
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
}

/** Tokens that let an AI agent (the NextUp MCP server) use this account. */
export async function fetchAccessTokens(): Promise<AccessToken[]> {
  const res = await apiFetch(`${API_URL}/api/auth/tokens`, { headers: authHeaders() });
  return handle<AccessToken[]>(res);
}

/** Creates a token. The plain `token` comes back only in this response. */
export async function createAccessToken(name: string): Promise<AccessToken & { token: string }> {
  const res = await apiFetch(`${API_URL}/api/auth/tokens`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ name }),
  });
  return handle<AccessToken & { token: string }>(res);
}

export async function revokeAccessToken(id: number): Promise<void> {
  const res = await apiFetch(`${API_URL}/api/auth/tokens/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!res.ok) await handle<never>(res);
}

/** Optional features of this API server (for example photo import needs a key on the server). */
export async function fetchFeatures(): Promise<{
  photoImport: boolean;
  voiceTranscribe?: boolean;
}> {
  const res = await apiFetch(`${API_URL}/api/features`);
  return handle<{ photoImport: boolean; voiceTranscribe?: boolean }>(res);
}

/** Sends a short voice clip to the API, which turns it into text. Nothing is saved. */
export async function transcribeClip(clip: Blob): Promise<string> {
  const lang = encodeURIComponent(navigator.language || "en");
  const res = await apiFetch(`${API_URL}/api/tasks/from-voice?lang=${lang}`, {
    method: "POST",
    headers: { "Content-Type": clip.type || "audio/webm", ...authHeaders() },
    body: clip,
  });
  return (await handle<{ text: string }>(res)).text;
}

export interface TaskDraft {
  title: string;
  dueDate: string | null;
  dueTime: string | null;
  priority: TaskPriority;
  notes: string | null;
  area: TaskArea | null;
}

/** Sends a photo to the API, which asks a vision model for task drafts. Nothing is saved. */
export async function readPhoto(image: string): Promise<TaskDraft[]> {
  const res = await apiFetch(`${API_URL}/api/tasks/from-photo`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ image, today: todayString() }),
  });
  return (await handle<{ drafts: TaskDraft[] }>(res)).drafts;
}
