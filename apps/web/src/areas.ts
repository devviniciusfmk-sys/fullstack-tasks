import type { TaskArea } from "./types";

/**
 * Suggests a life area from a task title, with plain word rules in English
 * and Portuguese. It only suggests: the composer shows "Health?" and the
 * user taps it to accept. Pure, so it is easy to test and costs nothing.
 */
const RULES: { area: TaskArea; words: string[] }[] = [
  {
    area: "health",
    words: [
      "dentist",
      "doctor",
      "gym",
      "workout",
      "run",
      "pharmacy",
      "medicine",
      "therapy",
      "exam",
      "checkup",
      "dentista",
      "médico",
      "medico",
      "consulta",
      "academia",
      "treino",
      "farmácia",
      "farmacia",
      "remédio",
      "remedio",
      "terapia",
      "exame",
      "vacina",
      "vaccine",
    ],
  },
  {
    area: "money",
    words: [
      "pay",
      "bill",
      "invoice",
      "bank",
      "tax",
      "taxes",
      "rent",
      "budget",
      "transfer",
      "card",
      "pagar",
      "conta",
      "boleto",
      "fatura",
      "banco",
      "imposto",
      "aluguel",
      "orçamento",
      "orcamento",
      "pix",
      "cartão",
      "cartao",
      "nota fiscal",
    ],
  },
  {
    area: "home",
    words: [
      "clean",
      "laundry",
      "groceries",
      "dishes",
      "fix",
      "repair",
      "cook",
      "plants",
      "trash",
      "limpar",
      "lavar",
      "roupa",
      "mercado",
      "compras",
      "louça",
      "louca",
      "consertar",
      "cozinhar",
      "plantas",
      "lixo",
      "faxina",
    ],
  },
  {
    area: "learning",
    words: [
      "study",
      "course",
      "read",
      "book",
      "english",
      "lesson",
      "practice",
      "certification",
      "class",
      "estudar",
      "curso",
      "ler",
      "livro",
      "inglês",
      "ingles",
      "aula",
      "praticar",
      "certificação",
      "certificacao",
      "prova",
    ],
  },
  {
    area: "work",
    words: [
      "meeting",
      "client",
      "deploy",
      "pull request",
      "pr",
      "review",
      "report",
      "email",
      "interview",
      "standup",
      "sprint",
      "demo",
      "reunião",
      "reuniao",
      "cliente",
      "relatório",
      "relatorio",
      "entrevista",
      "apresentação",
      "apresentacao",
      "proposta",
    ],
  },
  {
    area: "personal",
    words: [
      "birthday",
      "gift",
      "mom",
      "dad",
      "friend",
      "call",
      "trip",
      "party",
      "aniversário",
      "aniversario",
      "presente",
      "mãe",
      "mae",
      "pai",
      "amigo",
      "amiga",
      "ligar",
      "viagem",
      "festa",
      "família",
      "familia",
    ],
  },
];

function words(text: string): string {
  // Lowercase and keep letters (with accents), digits and spaces only, padded
  // with spaces so " pr " matches a whole word and not "print".
  return ` ${text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()} `;
}

/** The first area whose word is in the title, or null. */
export function suggestArea(title: string): TaskArea | null {
  const text = words(title);
  if (text.trim() === "") return null;
  for (const rule of RULES) {
    if (rule.words.some((w) => text.includes(` ${w} `))) return rule.area;
  }
  return null;
}
