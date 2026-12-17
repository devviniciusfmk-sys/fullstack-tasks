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
      dueTime: null,
      repeat: "daily",
      area: "money",
    });
    // The form resets after saving.
    expect(await screen.findByLabelText("Task title")).toHaveValue("");
  });

  it("offers a time once there is a date and saves it with the task", async () => {
    const onCreate = vi.fn().mockResolvedValue(true);
    render(<Composer onCreate={onCreate} />);
    fireEvent.change(screen.getByLabelText("Task title"), { target: { value: "Dentist" } });
    expect(screen.queryByLabelText("Time")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tomorrow" }));
    fireEvent.change(screen.getByLabelText("Time"), { target: { value: "14:30" } });
    fireEvent.click(screen.getByRole("button", { name: "Add task" }));
    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({ dueDate: dateAfter(1, todayString()), dueTime: "14:30" }),
    );
  });

  it("drops the time when the date is taken away", async () => {
    const onCreate = vi.fn().mockResolvedValue(true);
    render(<Composer onCreate={onCreate} />);
    fireEvent.change(screen.getByLabelText("Task title"), { target: { value: "Dentist" } });
    fireEvent.click(screen.getByRole("button", { name: "Tomorrow" }));
    fireEvent.change(screen.getByLabelText("Time"), { target: { value: "14:30" } });
    fireEvent.click(screen.getByRole("button", { name: "Tomorrow" }));
    expect(screen.queryByLabelText("Time")).toBeNull();
    // Picking a day again does not bring the old time back.
    fireEvent.click(screen.getByRole("button", { name: "Today" }));
    expect(screen.getByLabelText("Time")).toHaveValue("");
    fireEvent.click(screen.getByRole("button", { name: "Today" }));
    fireEvent.click(screen.getByRole("button", { name: "Add task" }));
    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({ dueDate: null, dueTime: null }),
    );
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
      onerror: (() => void) | null = null;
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
        "Listening… tap the mic again to stop.",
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

    it("says before the first tap that the audio goes to Groq", () => {
      stubRecorder();
      render(<Composer onCreate={vi.fn()} onTranscribe={vi.fn()} />);
      const mic = screen.getByRole("button", { name: "Add a task by voice" });
      expect(mic).toHaveAccessibleDescription(/sends it to Groq/);
      expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled();
      unstub();
    });

    it("records and sends nothing when the composer closes while the permission is open", async () => {
      let grant: (stream: unknown) => void = () => {};
      const trackStop = vi.fn();
      Object.defineProperty(navigator, "mediaDevices", {
        configurable: true,
        value: { getUserMedia: () => new Promise((resolve) => (grant = resolve)) },
      });
      const created: FakeRecorder[] = [];
      const Spy = class extends FakeRecorder {
        constructor() {
          super();
          created.push(this);
        }
      };
      vi.stubGlobal("MediaRecorder", Spy);
      const transcribe = vi.fn();
      const { unmount } = render(<Composer onCreate={vi.fn()} onTranscribe={transcribe} />);
      fireEvent.click(screen.getByRole("button", { name: "Add a task by voice" }));
      unmount();
      await act(async () => {
        grant({ getTracks: () => [{ stop: trackStop }] });
      });
      expect(created).toHaveLength(0);
      expect(trackStop).toHaveBeenCalled();
      expect(transcribe).not.toHaveBeenCalled();
      unstub();
    });

    it("drops the clip and keeps the typed title when the recorder fails", async () => {
      stubRecorder();
      const transcribe = vi.fn();
      render(<Composer onCreate={vi.fn()} onTranscribe={transcribe} />);
      fireEvent.change(screen.getByLabelText("Task title"), { target: { value: "Typed title" } });
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Add a task by voice" }));
      });
      await act(async () => {
        FakeRecorder.last.onerror?.();
        FakeRecorder.last.stop();
      });
      expect(transcribe).not.toHaveBeenCalled();
      expect(screen.getByLabelText("Task title")).toHaveValue("Typed title");
      expect(screen.getByRole("status")).toHaveTextContent(/Voice input stopped/);
      unstub();
    });

    it("records nothing when the tab is hidden while the permission is open, even after coming back", async () => {
      let grant: (stream: unknown) => void = () => {};
      const trackStop = vi.fn();
      const created: FakeRecorder[] = [];
      vi.stubGlobal(
        "MediaRecorder",
        class extends FakeRecorder {
          constructor() {
            super();
            created.push(this);
          }
        },
      );
      Object.defineProperty(navigator, "mediaDevices", {
        configurable: true,
        value: { getUserMedia: () => new Promise((resolve) => (grant = resolve)) },
      });
      const transcribe = vi.fn();
      render(<Composer onCreate={vi.fn()} onTranscribe={transcribe} />);
      fireEvent.click(screen.getByRole("button", { name: "Add a task by voice" }));
      Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
      await act(async () => {
        document.dispatchEvent(new Event("visibilitychange"));
      });
      // The user comes back before the permission answer arrives.
      Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
      await act(async () => {
        grant({ getTracks: () => [{ stop: trackStop }] });
      });
      expect(trackStop).toHaveBeenCalled();
      expect(created).toHaveLength(0);
      expect(transcribe).not.toHaveBeenCalled();
      expect(screen.getByRole("button", { name: "Add a task by voice" })).toBeInTheDocument();
      unstub();
    });

    it("cancels without sending when the page is hidden while recording", async () => {
      stubRecorder();
      const transcribe = vi.fn();
      render(<Composer onCreate={vi.fn()} onTranscribe={transcribe} />);
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Add a task by voice" }));
      });
      Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
      await act(async () => {
        document.dispatchEvent(new Event("visibilitychange"));
      });
      Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
      expect(transcribe).not.toHaveBeenCalled();
      expect(screen.getByRole("button", { name: "Add a task by voice" })).toBeInTheDocument();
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
