import { dateAfter, todayString } from "./dueDates";
import type { RepeatRule, TaskPriority } from "./types";

export interface SpokenTask {
  title: string;
  priority: TaskPriority | null;
  dueDate: string | null;
  repeat: RepeatRule | null;
}

/** Matches whole words, accents included (\b treats "ã" as a word break). */
function words(source: string): RegExp {
  return new RegExp(`(?<![\\p{L}\\d])(?:${source})(?![\\p{L}\\d])`, "iu");
}

// English and Portuguese, because that is who uses the app today.
// Each rule removes the words it understood, and what is left is the title.
const PRIORITY_RULES: [RegExp, TaskPriority][] = [
  [words("high priority|urgent|important|prioridade alta|urgente|importante"), "high"],
  [words("low priority|prioridade baixa|sem pressa"), "low"],
  [words("medium priority|normal priority|prioridade m[ée]dia"), "medium"],
];

const REPEAT_RULES: [RegExp, RepeatRule][] = [
  [words("every day|daily|todo dia|todos os dias|diariamente"), "daily"],
  [words("every week|weekly|toda semana|todas as semanas|semanalmente"), "weekly"],
  [words("every month|monthly|todo m[eê]s|todos os meses|mensalmente"), "monthly"],
];

const WEEKDAYS: [string, number][] = [
  ["sunday|domingo", 0],
  ["monday|segunda(?:-feira)?", 1],
  ["tuesday|ter[cç]a(?:-feira)?", 2],
  ["wednesday|quarta(?:-feira)?", 3],
  ["thursday|quinta(?:-feira)?", 4],
  ["friday|sexta(?:-feira)?", 5],
  ["saturday|s[áa]bado", 6],
];

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  um: 1,
  dois: 2,
  três: 3,
  tres: 3,
  quatro: 4,
  cinco: 5,
  seis: 6,
  sete: 7,
};

function take(text: string, pattern: RegExp): [boolean, string] {
  if (!pattern.test(text)) return [false, text];
  return [true, text.replace(pattern, " ")];
}

function findDueDate(text: string, today: string): [string | null, string] {
  let rest = text;
  let hit: boolean;

  [hit, rest] = take(rest, words("day after tomorrow|depois de amanh[ãa]"));
  if (hit) return [dateAfter(2, today), rest];
  [hit, rest] = take(rest, words("tomorrow|amanh[ãa]"));
  if (hit) return [dateAfter(1, today), rest];
  [hit, rest] = take(rest, words("today|tonight|hoje"));
  if (hit) return [today, rest];

  const inDays = rest.match(words("(?:in|em|daqui a)\\s+(\\d+|\\p{L}+)\\s+(?:days?|dias?)"));
  if (inDays) {
    const n = Number(inDays[1]) || NUMBER_WORDS[inDays[1].toLowerCase()];
    if (n) return [dateAfter(n, today), rest.replace(inDays[0], " ")];
  }

  for (const [name, weekday] of WEEKDAYS) {
    const pattern = words(`(?:on |next |this |na |no |nesta |neste |pr[óo]xima )?(?:${name})`);
    const match = rest.match(pattern);
    if (!match) continue;
    const [y, m, d] = today.split("-").map(Number);
    const now = new Date(y, m - 1, d).getDay();
    // "Friday" said on a Friday means next week, not today.
    const ahead = (weekday - now + 7) % 7 || 7;
    return [dateAfter(ahead, today), rest.replace(match[0], " ")];
  }
  return [null, rest];
}

/**
 * Turns what the user said into a task draft. "Send the invoice tomorrow,
 * high priority" becomes the title "Send the invoice", due tomorrow, high.
 * Words it does not know stay in the title, so nothing is lost.
 */
export function parseSpokenTask(transcript: string, today = todayString()): SpokenTask {
  let rest = ` ${transcript.trim()} `;
  let priority: TaskPriority | null = null;
  let repeat: RepeatRule | null = null;

  for (const [pattern, value] of PRIORITY_RULES) {
    const [hit, next] = take(rest, pattern);
    if (hit) {
      priority = value;
      rest = next;
      break;
    }
  }
  for (const [pattern, value] of REPEAT_RULES) {
    const [hit, next] = take(rest, pattern);
    if (hit) {
      repeat = value;
      rest = next;
      break;
    }
  }
  const [dueDate, left] = findDueDate(rest, today);

  const title = left
    .replace(/\s+/g, " ")
    .replace(/\s+([,.!?])/g, "$1")
    .replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, "")
    .replace(/\s+(and|e|with|com|for|para)$/i, "")
    .trim()
    .replace(/[\s,.;:-]+$/g, "");

  return {
    title: title.charAt(0).toUpperCase() + title.slice(1),
    priority,
    dueDate,
    repeat,
  };
}
