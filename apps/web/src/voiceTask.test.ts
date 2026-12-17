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
      dueTime: null,
      repeat: null,
    });
  });

  it("understands Portuguese", () => {
    expect(parseSpokenTask("pagar o aluguel amanhã urgente", TODAY)).toEqual({
      title: "Pagar o aluguel",
      priority: "high",
      dueDate: "2026-12-17",
      dueTime: null,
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

  it("reads a time of day and keeps lengths and plain numbers in the title", () => {
    const at = (text: string) => parseSpokenTask(text, TODAY);
    expect(at("dentist tomorrow at 3pm")).toMatchObject({
      title: "Dentist",
      dueDate: "2026-12-17",
      dueTime: "15:00",
    });
    expect(at("call Ana at 9:30 am friday").dueTime).toBe("09:30");
    expect(at("meeting at 12 pm").dueTime).toBe("12:00");
    expect(at("standup 15:30").dueTime).toBe("15:30");
    expect(at("dentista amanhã às 14h")).toMatchObject({
      title: "Dentista",
      dueDate: "2026-12-17",
      dueTime: "14:00",
    });
    expect(at("reunião 14h30").dueTime).toBe("14:30");
    expect(at("buscar a Ana às 3 da tarde").dueTime).toBe("15:00");
    expect(at("jantar às 8 horas da noite").dueTime).toBe("20:00");
    // A time with no day means today; the draft shows it before saving.
    expect(at("pay the bill at 5pm").dueDate).toBe(TODAY);
    // Not a time: a length, a page, an impossible hour.
    expect(at("estudar 2h").dueTime).toBeNull();
    expect(at("estudar 2 horas").title).toBe("Estudar 2 horas");
    expect(at("read chapter 4").dueTime).toBeNull();
    expect(at("call at 13pm").dueTime).toBeNull();
    // Found by review: a length, a verse and a broken am/pm.
    expect(at("estudar por 1h30")).toMatchObject({
      title: "Estudar por 1h30",
      dueTime: null,
      dueDate: null,
    });
    expect(at("study for 2h")).toMatchObject({ dueTime: null, dueDate: null });
    expect(at("Read John 3:16")).toMatchObject({ title: "Read John 3:16", dueTime: null });
    expect(at("Call at 13:30 pm")).toMatchObject({ title: "Call at 13:30 pm", dueTime: null });
    expect(at("call at 9:05").dueTime).toBe("09:05");
    // "for" only marks a length when there is no am/pm.
    expect(at("Set alarm for 3pm").dueTime).toBe("15:00");
    expect(at("Set alarm for 10:30 pm").dueTime).toBe("22:30");
    expect(at("Study for 1h30").dueTime).toBeNull();
    expect(at("30 minutes of English").dueTime).toBeNull();
  });

  it("keeps everything else in the title", () => {
    expect(parseSpokenTask("buy milk", TODAY)).toEqual({
      title: "Buy milk",
      priority: null,
      dueDate: null,
      dueTime: null,
      repeat: null,
    });
  });
});
