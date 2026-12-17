import { ApiError } from "./client.js";

export interface ToolResult {
  [key: string]: unknown;
  content: { type: "text"; text: string }[];
  isError?: boolean;
}

export function ok(data: unknown): ToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data, null, 2);
  return { content: [{ type: "text", text }] };
}

export function fail(message: string): ToolResult {
  return { content: [{ type: "text", text: message }], isError: true };
}

/** Wraps a handler so a failed API call becomes a short error the model can read. */
export function safely<A>(handler: (args: A) => Promise<ToolResult>) {
  return async (args: A): Promise<ToolResult> => {
    try {
      return await handler(args);
    } catch (error) {
      if (error instanceof ApiError) return fail(error.message);
      if (error instanceof Error && error.name === "TimeoutError") {
        return fail("NextUp did not answer in time. The free API may be waking up; try again.");
      }
      return fail(error instanceof Error ? error.message : String(error));
    }
  };
}
