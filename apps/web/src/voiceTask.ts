import { dateAfter, todayString } from "./dueDates";
import type { RepeatRule, TaskPriority } from "./types";

export interface SpokenTask {
  title: string;
  priority: TaskPriority | null;
  dueDate: string | null;
  /** "HH:MM" when the sentence had a time ("at 3pm", "às 14h"), or null. */
  dueTime: string | null;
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

const PERIOD = "(?:\\s+(?:da|de) (tarde|noite|manh[ãa]))?";

// Only clear clock talk counts: "3pm", "15:30", "14h30", "às 14h", "às 9
// horas". When it is not clearly a time of day, the words stay in the title:
// a length ("study for 1h30", "2 horas"), a reference ("John 3:16", "chapter
// 4") or a broken one ("13:30 pm").
const AT = "(?:at |[àa]s )";
// "for 1h30", "por 2h", "durante 1:30" are lengths, not times.
const NOT_A_LENGTH = "(?<!(?:for|por|durante|during|de|of|in|em) )";
// AM/PM is never a length, so "set an alarm for 3pm" is a time.
const AM_PM = words(`${AT}?(\\d{1,2})(?::(\\d{2}))?\\s*([ap])\\.?m\\.?`);
const TIME_RULES: RegExp[] = [
  // With "at"/"às", any clock time: "at 9:05", "às 14h30".
  words(`${AT}(\\d{1,2})(?::|h)(\\d{2})()${PERIOD}`),
  // Without it, only a two-digit hour on a round minute ("15:30", "14h30"),
  // so "3:16" and "1h12" stay in the title.
  words(`${NOT_A_LENGTH}(\\d{2})(?::|h)([0-5][05])()${PERIOD}`),
  words(`${AT}(\\d{1,2})(?:h| horas?| o'?clock)()()${PERIOD}`),
  words(`${AT}(\\d{1,2})()()\\s+(?:da|de) (tarde|noite|manh[ãa])`),
];

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function clock(hours: number, minutes: number): string | null {
  return hours > 23 || minutes > 59 ? null : `${pad(hours)}:${pad(minutes)}`;
}

function findDueTime(text: string): [string | null, string] {
  const amPm = text.match(AM_PM);
  if (amPm) {
    const hours = Number(amPm[1]);
    const minutes = Number(amPm[2] ?? 0);
    // "13:30 pm" is not a time anyone says: keep it all in the title.
    if (hours < 1 || hours > 12 || minutes > 59) return [null, text];
    const time = clock((hours % 12) + (amPm[3].toLowerCase() === "p" ? 12 : 0), minutes);
    return [time, text.replace(amPm[0], " ")];
  }
  for (const pattern of TIME_RULES) {
    const match = text.match(pattern);
    if (!match) continue;
    let hours = Number(match[1]);
    const period = match[4]?.toLowerCase();
    if ((period === "tarde" || period === "noite") && hours < 12) hours += 12;
    const time = clock(hours, Number(match[2] || 0));
    if (time) return [time, text.replace(match[0], " ")];
  }
  return [null, text];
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
  const [dueTime, withoutTime] = findDueTime(rest);
  const [spokenDate, left] = findDueDate(withoutTime, today);
  // "Dentist at 3pm" with no day means today; the draft shows it before saving.
  const dueDate = spokenDate ?? (dueTime ? today : null);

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
    dueTime,
    repeat,
  };
}
