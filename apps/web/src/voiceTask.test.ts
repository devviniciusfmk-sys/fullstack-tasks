import { describe, expect, it } from "vitest";
import { dateAfter } from "./dueDates";
import { parseSpokenTask } from "./voiceTask";

// A Wednesday, so weekday names are easy to check.
const TODAY = "2026-12-16";

describe("parseSpokenTask", () => {
  it("pulls the date and priority out of the title", () => {
    expect(parseSpokenTask("send the invoice tomorrow, high priority", TODAY)).toEqual({
      title: "Send the invoice",
      priority: "high",
      dueDate: dateAfter(1, TODAY),
      repeat: null,
    });
  });

  it("understands Portuguese", () => {
    expect(parseSpokenTask("pagar o aluguel amanhã urgente", TODAY)).toEqual({
      title: "Pagar o aluguel",
      priority: "high",
      dueDate: "2026-12-17",
      repeat: null,
    });
  });

  it("reads repeats", () => {
    const task = parseSpokenTask("30 minutes of English every day", TODAY);
    expect(task.title).toBe("30 minutes of English");
    expect(task.repeat).toBe("daily");
  });

  it("finds the next weekday, never today", () => {
    expect(parseSpokenTask("call the bank on friday", TODAY).dueDate).toBe("2026-12-18");
    expect(parseSpokenTask("team sync wednesday", TODAY).dueDate).toBe("2026-12-23");
    expect(parseSpokenTask("dentista na segunda", TODAY).dueDate).toBe("2026-12-21");
  });

  it("reads 'in N days' with digits or words", () => {
    expect(parseSpokenTask("renew the domain in 3 days", TODAY).dueDate).toBe("2026-12-19");
    expect(parseSpokenTask("renovar o domínio em dois dias", TODAY).dueDate).toBe("2026-12-18");
  });

  it("keeps everything else in the title", () => {
    expect(parseSpokenTask("buy milk", TODAY)).toEqual({
      title: "Buy milk",
      priority: null,
      dueDate: null,
      repeat: null,
    });
  });
});
