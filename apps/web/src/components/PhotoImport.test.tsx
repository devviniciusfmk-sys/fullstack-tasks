import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PhotoImport } from "./PhotoImport";

const api = vi.hoisted(() => ({ readPhoto: vi.fn() }));
vi.mock("../api", () => api);
vi.mock("../photo", () => ({
  photoToDataUrl: vi.fn().mockResolvedValue("data:image/jpeg;base64,AAAA"),
}));

function pickPhoto(): void {
  const input = screen.getByLabelText("Photo") as HTMLInputElement;
  const file = new File(["x"], "card.jpg", { type: "image/jpeg" });
  fireEvent.change(input, { target: { files: [file] } });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("PhotoImport", () => {
  it("shows the drafts and adds only the ones the user keeps, after edits", async () => {
    api.readPhoto.mockResolvedValue([
      {
        title: "Dentist appointment",
        dueDate: "2026-12-18",
        dueTime: "14:30",
        priority: "high",
        notes: "Dr. Lima",
      },
      { title: "Bring the X-ray", dueDate: null, dueTime: null, priority: "medium", notes: null },
    ]);
    const onCreate = vi.fn().mockResolvedValue(true);
    const onClose = vi.fn();
    render(<PhotoImport onCreate={onCreate} onClose={onClose} />);
    pickPhoto();

    expect(await screen.findByRole("list", { name: "Suggested tasks" })).toBeInTheDocument();
    expect(onCreate).not.toHaveBeenCalled();

    // Nothing is ticked at first: the user picks after reading.
    expect(screen.getByRole("button", { name: "Add 0 tasks" })).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox", { name: 'Add "Dentist appointment"' }));
    fireEvent.change(screen.getByLabelText("Title of suggestion 1"), {
      target: { value: "Dentist at 14:30" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add 1 task" }));

    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onCreate).toHaveBeenCalledWith({
      title: "Dentist at 14:30",
      description: "Dr. Lima",
      priority: "high",
      dueDate: "2026-12-18",
      dueTime: "14:30",
      repeat: "none",
    });
  });

  it("says where the photo goes before the user picks one", () => {
    render(<PhotoImport onCreate={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByText(/sent to OpenRouter/)).toBeInTheDocument();
  });

  it("shows the API error and lets the user try again", async () => {
    api.readPhoto.mockRejectedValue(new Error("You can read up to 10 photos a day. Try tomorrow."));
    render(<PhotoImport onCreate={vi.fn()} onClose={vi.fn()} />);
    pickPhoto();
    expect(await screen.findByRole("alert")).toHaveTextContent(/10 photos a day/);
    expect(screen.getByRole("button", { name: "Choose or take a photo" })).toBeInTheDocument();
  });

  it("says so when the photo has no tasks", async () => {
    api.readPhoto.mockResolvedValue([]);
    render(<PhotoImport onCreate={vi.fn()} onClose={vi.fn()} />);
    pickPhoto();
    expect(await screen.findByText("No tasks found in this photo.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add 0 tasks" })).toBeDisabled();
  });
});
