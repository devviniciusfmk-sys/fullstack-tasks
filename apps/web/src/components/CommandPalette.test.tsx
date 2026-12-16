import { fireEvent, render, screen } from "@testing-library/react";
import { Moon } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import type { Task } from "../types";
import { CommandPalette } from "./CommandPalette";

const tasks = [
  { id: 1, title: "Write the README", status: "todo" },
  { id: 2, title: "Record the demo", status: "done" },
] as Task[];

function setup() {
  const props = {
    open: true,
    onClose: vi.fn(),
    tasks,
    commands: [{ id: "theme", label: "Switch to dark mode", icon: Moon, run: vi.fn() }],
    onCreate: vi.fn(),
    onPickTask: vi.fn(),
  };
  render(<CommandPalette {...props} />);
  return { ...props, input: screen.getByRole("combobox") };
}

describe("CommandPalette", () => {
  it("keeps Tab inside the dialog and closes on Escape from anywhere in it", () => {
    const { input, onClose } = setup();
    const option = screen.getByRole("option", { name: /Switch to dark mode/ });
    option.focus();
    fireEvent.keyDown(option, { key: "Tab" });
    expect(input).toHaveFocus();
    fireEvent.keyDown(option, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });

  it("lists commands when the box is empty", () => {
    setup();
    expect(screen.getByRole("option", { name: /Switch to dark mode/ })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Write the README/ })).not.toBeInTheDocument();
  });

  it("adds what you typed as a new task with Enter", () => {
    const { input, onCreate, onClose } = setup();
    fireEvent.change(input, { target: { value: "Call the bank" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onCreate).toHaveBeenCalledWith("Call the bank");
    expect(onClose).toHaveBeenCalled();
  });

  it("finds a task and picks it with the arrow keys", () => {
    const { input, onPickTask } = setup();
    fireEvent.change(input, { target: { value: "readme" } });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onPickTask).toHaveBeenCalledWith(tasks[0]);
  });

  it("closes with Escape", () => {
    const { input, onClose } = setup();
    fireEvent.keyDown(input, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });
});
