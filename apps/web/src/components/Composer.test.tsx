import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { dateAfter, todayString } from "../dueDates";
import { Composer } from "./Composer";

describe("Composer", () => {
  it("creates a task with the chosen priority, date and repeat", async () => {
    const onCreate = vi.fn().mockResolvedValue(true);
    render(<Composer onCreate={onCreate} />);
    fireEvent.change(screen.getByLabelText("Task title"), { target: { value: "Pay the rent" } });
    fireEvent.click(screen.getByRole("button", { name: "High" }));
    fireEvent.click(screen.getByRole("button", { name: "Tomorrow" }));
    fireEvent.click(screen.getByRole("button", { name: "Repeat" }));
    fireEvent.click(screen.getByRole("button", { name: "Add task" }));
    expect(onCreate).toHaveBeenCalledWith({
      title: "Pay the rent",
      description: "",
      priority: "high",
      dueDate: dateAfter(1, todayString()),
      repeat: "daily",
    });
    // The form resets after saving.
    expect(await screen.findByLabelText("Task title")).toHaveValue("");
  });

  it("keeps the draft when the server refuses the task", async () => {
    const onCreate = vi.fn().mockResolvedValue(false);
    render(<Composer onCreate={onCreate} />);
    fireEvent.change(screen.getByLabelText("Task title"), { target: { value: "Pay the rent" } });
    fireEvent.click(screen.getByRole("button", { name: "Add task" }));
    await vi.waitFor(() => expect(onCreate).toHaveBeenCalled());
    await vi.waitFor(() =>
      expect(screen.getByRole("button", { name: "Add task" })).not.toBeDisabled(),
    );
    expect(screen.getByLabelText("Task title")).toHaveValue("Pay the rent");
  });

  it("does nothing without a title", () => {
    const onCreate = vi.fn();
    render(<Composer onCreate={onCreate} />);
    expect(screen.getByRole("button", { name: "Add task" })).toBeDisabled();
  });

  it("starts with today's date in the Today view", () => {
    render(<Composer onCreate={vi.fn()} defaultDueDate={todayString()} />);
    expect(screen.getByRole("button", { name: "Today" })).toHaveAttribute("aria-pressed", "true");
  });

  it("hides the mic when the browser has no speech recognition", () => {
    render(<Composer onCreate={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Add a task by voice" })).toBeNull();
  });

  it("fills the draft from speech and waits for Enter", async () => {
    // A fake recognizer that "hears" one sentence and stops.
    class FakeRecognition {
      lang = "";
      interimResults = false;
      continuous = false;
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        queueMicrotask(() => {
          this.onresult?.({
            resultIndex: 0,
            results: [
              { isFinal: true, 0: { transcript: "send the invoice tomorrow high priority" } },
            ],
          });
          this.onend?.();
        });
      }
      stop() {}
      abort() {}
    }
    vi.stubGlobal("webkitSpeechRecognition", FakeRecognition);
    const onCreate = vi.fn().mockResolvedValue(true);
    render(<Composer onCreate={onCreate} />);
    fireEvent.click(screen.getByRole("button", { name: "Add a task by voice" }));

    expect(await screen.findByDisplayValue("Send the invoice")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "High" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Tomorrow" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(onCreate).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
