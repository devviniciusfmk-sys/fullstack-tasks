import { act, fireEvent, render, screen } from "@testing-library/react";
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
    // "rent" suggests Money; it is saved only after the tap.
    fireEvent.click(screen.getByRole("button", { name: "Use the suggested area: Money" }));
    expect(screen.queryByRole("button", { name: /suggested area/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Add task" }));
    expect(onCreate).toHaveBeenCalledWith({
      title: "Pay the rent",
      description: "",
      priority: "high",
      dueDate: dateAfter(1, todayString()),
      repeat: "daily",
      area: "money",
    });
    // The form resets after saving.
    expect(await screen.findByLabelText("Task title")).toHaveValue("");
  });

  it("never saves a suggested area that was not tapped", async () => {
    const onCreate = vi.fn().mockResolvedValue(true);
    render(<Composer onCreate={onCreate} />);
    fireEvent.change(screen.getByLabelText("Task title"), { target: { value: "Dentist at 3pm" } });
    expect(
      screen.getByRole("button", { name: "Use the suggested area: Health" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add task" }));
    expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ area: null }));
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

  it("keeps the draft when the mic fails mid-sentence, and blocks saving while it listens", async () => {
    // Interim guess first, then a network error: nothing should change.
    let recognizer: {
      onresult: ((e: unknown) => void) | null;
      onerror: ((e: unknown) => void) | null;
      onend: (() => void) | null;
    } | null = null;
    class FakeRecognition {
      lang = "";
      interimResults = false;
      continuous = false;
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        recognizer = this;
      }
      stop() {}
      abort() {}
    }
    vi.stubGlobal("webkitSpeechRecognition", FakeRecognition);
    const onCreate = vi.fn().mockResolvedValue(true);
    render(<Composer onCreate={onCreate} />);
    fireEvent.change(screen.getByLabelText("Task title"), { target: { value: "Old draft" } });
    fireEvent.click(screen.getByRole("button", { name: "Add a task by voice" }));

    act(() => {
      recognizer?.onresult?.({
        resultIndex: 0,
        results: [{ isFinal: false, 0: { transcript: "call the" } }],
      });
    });
    expect(screen.getByRole("button", { name: "Add task" })).toBeDisabled();
    fireEvent.submit(screen.getByRole("form", { name: "Add a task" }));
    expect(onCreate).not.toHaveBeenCalled();

    act(() => {
      recognizer?.onerror?.({ error: "network" });
      recognizer?.onend?.();
    });
    expect(screen.getByLabelText("Task title")).toHaveValue("Old draft");
    expect(screen.getByRole("status")).toHaveTextContent(/internet connection/);
    vi.unstubAllGlobals();
  });

  describe("server voice, where the browser has no speech engine", () => {
    class FakeRecorder {
      static last: FakeRecorder;
      state: "inactive" | "recording" = "inactive";
      mimeType = "audio/webm";
      ondataavailable: ((e: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      constructor() {
        FakeRecorder.last = this;
      }
      start() {
        this.state = "recording";
      }
      stop() {
        this.state = "inactive";
        this.ondataavailable?.({ data: new Blob(["clip"], { type: "audio/webm" }) });
        this.onstop?.();
      }
    }
    const stopTrack = vi.fn();
    function stubRecorder() {
      vi.stubGlobal("MediaRecorder", FakeRecorder);
      Object.defineProperty(navigator, "mediaDevices", {
        configurable: true,
        value: {
          getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [{ stop: stopTrack }] }),
        },
      });
    }
    function unstub() {
      vi.unstubAllGlobals();
      Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: undefined });
    }

    it("hides the mic when the server cannot transcribe either", () => {
      stubRecorder();
      render(<Composer onCreate={vi.fn()} />);
      expect(screen.queryByRole("button", { name: "Add a task by voice" })).toBeNull();
      unstub();
    });

    it("records a clip, sends it and fills the draft", async () => {
      stubRecorder();
      const transcribe = vi.fn().mockResolvedValue("call the bank tomorrow high priority");
      render(<Composer onCreate={vi.fn()} onTranscribe={transcribe} />);
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Add a task by voice" }));
      });
      expect(screen.getByRole("button", { name: "Stop listening" })).toBeInTheDocument();
      expect(screen.getByLabelText("Task title")).toHaveValue(
        "Listening… tap the mic again to stop. The clip goes to Groq, a speech service, to turn it into text.",
      );
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Stop listening" }));
      });
      expect(transcribe).toHaveBeenCalledTimes(1);
      expect((transcribe.mock.calls[0][0] as Blob).type).toBe("audio/webm");
      expect(stopTrack).toHaveBeenCalled();
      expect(screen.getByLabelText("Task title")).toHaveValue("Call the bank");
      unstub();
    });

    it("keeps the draft and shows the server's message when it fails", async () => {
      stubRecorder();
      const transcribe = vi
        .fn()
        .mockRejectedValue(new Error("You can send up to 30 voice clips a day."));
      render(<Composer onCreate={vi.fn()} onTranscribe={transcribe} />);
      fireEvent.change(screen.getByLabelText("Task title"), { target: { value: "Old draft" } });
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Add a task by voice" }));
      });
      await act(async () => {
        FakeRecorder.last.stop();
      });
      expect(screen.getByLabelText("Task title")).toHaveValue("Old draft");
      expect(screen.getByRole("status")).toHaveTextContent(/30 voice clips/);
      unstub();
    });
  });
});
