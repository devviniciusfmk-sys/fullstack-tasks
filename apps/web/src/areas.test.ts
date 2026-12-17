import { describe, expect, it } from "vitest";
import { suggestArea } from "./areas";

describe("suggestArea", () => {
  it("suggests an area from words in English and Portuguese", () => {
    expect(suggestArea("Dentist on Friday")).toBe("health");
    expect(suggestArea("Consulta no dentista sexta")).toBe("health");
    expect(suggestArea("Pagar o boleto da luz")).toBe("money");
    expect(suggestArea("Send the invoice")).toBe("money");
    expect(suggestArea("Estudar inglês 30 minutos")).toBe("learning");
    expect(suggestArea("Review the PR")).toBe("work");
    expect(suggestArea("Comprar presente da mãe")).toBe("personal");
    expect(suggestArea("Lavar a roupa")).toBe("home");
  });

  it("matches whole words only and returns null when nothing fits", () => {
    expect(suggestArea("Print the boarding pass")).toBeNull();
    expect(suggestArea("Something vague")).toBeNull();
    expect(suggestArea("")).toBeNull();
  });
});
