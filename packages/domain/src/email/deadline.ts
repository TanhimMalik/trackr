import { dueMoment, type Due } from "../assessments";
import type { EmailContent } from "./types";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** A deadline further off than this is some other date. */
const MAX_DAYS_AHEAD = 120;

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const NUMBER_WORDS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  fourteen: 14,
  thirty: 30,
};

// "5 days", "five (5) business days", "48-hour". A range ("1-2 days") isn't one.
const SPAN = String.raw`(\d{1,3}|${Object.keys(NUMBER_WORDS).join("|")})(?: \(\d{1,3}\))?[ -](?:(business|working) |calendar |full )?(hour|hr|day|week)s?\b`;

const EXPIRES_IN = new RegExp(
  String.raw`\bexpir(?:e|es|ing) (?:in|within|after) (?:the next )?${SPAN}`,
  "gi",
);
const VALID_FOR = new RegExp(
  String.raw`\b(?:valid|active|open|available|accessible) (?:only )?for (?:the next )?${SPAN}`,
  "gi",
);
const HAVE = new RegExp(
  String.raw`\b(?:have|given|get) (?:up to |only |exactly )?${SPAN}`,
  "gi",
);
const WITHIN = new RegExp(
  String.raw`\b(?:within|in) (?:the )?(?:next )?${SPAN}`,
  "gi",
);

// What the person does by the deadline, and what the employer does after it.
const ACTION =
  /\b(?:complet(?:e|ing)|submit(?:ting)?|finish(?:ing)?|tak(?:e|ing)|start(?:ed|ing)?|begin|attempt|return)\b/gi;
const REPLY =
  /\b(?:respond|reply|replies|get(?:ting)? back|reach(?:ing)? out|contact|in touch|review|follow(?:ing)? up|hear|let you know|notify|results?|feedback|decision)\b/gi;
const TASK =
  /\b(?:assessment|test|challenge|assignment|exercise|project|link|invit(?:e|ation)|window)\b/i;

const TO_DO_IT =
  /^.{0,70}?\bto (?:complete|submit|finish|take|start|begin|do|return|attempt)\b/i;
// Counted from when they start or finish, not from the email.
const FROM_STARTING =
  /\b(?:once|after|when|from when|upon|from the (?:time|moment)) (?:you(?:'ve| have)? |it is |it's )?(?:start|begin|open|click|launch|access)/i;
const OF_FINISHING =
  /^ (?:of|after|from) (?:\w+ )?(?:complet|submi|finish|tak)/i;

const lastIndex = (pattern: RegExp, text: string) =>
  [...text.matchAll(pattern)].at(-1)?.index ?? -1;

/** "Complete it ... within", not "we'll respond within". */
const employerActs = (before: string) =>
  lastIndex(REPLY, before) > lastIndex(ACTION, before);

function sentences({ subject, body }: Pick<EmailContent, "subject" | "body">) {
  return `${subject}\n\n${body}`
    .replace(/[\u200b-\u200d\u2060\ufeff]/g, "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\b([ap])\.m\.?/gi, "$1m")
    .replace(new RegExp(String.raw`\b(${MONTHS.join("|")}|sept)\.`, "gi"), "$1")
    .split(/(?<=[.!?])\s+|\n\s*\n/)
    .map((sentence) => sentence.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

function addBusinessDays(from: Date, days: number): Date {
  const date = new Date(from);
  for (let left = days; left > 0;) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (date.getUTCDay() % 6 !== 0) left--;
  }
  return date;
}

function countedDue(sentence: string, receivedAt: Date): Due[] {
  const found: Due[] = [];
  const read = (
    pattern: RegExp,
    minHours: number,
    applies: (before: string, after: string) => boolean,
  ) => {
    for (const match of sentence.matchAll(pattern)) {
      const [all, amount, business, unit] = match;
      const before = sentence.slice(0, match.index);
      const after = sentence.slice(match.index + all.length);
      const count = NUMBER_WORDS[amount!.toLowerCase()] ?? Number(amount);
      const hours =
        count * { hour: 1, hr: 1, day: 24, week: 168 }[unit!.toLowerCase()]!;
      // Under a day is how long the test takes, unless it says it expires.
      if (hours < minHours || hours > MAX_DAYS_AHEAD * 24) continue;
      if (FROM_STARTING.test(sentence) || !applies(before, after)) continue;
      const at =
        business && unit!.toLowerCase() === "day"
          ? addBusinessDays(receivedAt, count)
          : new Date(receivedAt.getTime() + hours * HOUR_MS);
      found.push({ kind: "counted", at: at.toISOString() });
    }
  };
  read(EXPIRES_IN, 1, () => true);
  read(VALID_FOR, 24, () => TASK.test(sentence));
  read(HAVE, 24, (_, after) => TO_DO_IT.test(after));
  read(
    WITHIN,
    24,
    (before, after) =>
      !OF_FINISHING.test(after) &&
      !employerActs(before) &&
      (lastIndex(ACTION, before) >= 0 ||
        /^,? (?:please |you (?:must|should|need to) )?(?:complete|submit|finish|take)\b/i.test(
          after,
        )),
  );
  return found;
}

const DATE = new RegExp(
  [
    String.raw`\b(?<month>${MONTHS.join("|")})[a-z]* (?<day>\d{1,2})(?:st|nd|rd|th)?(?!\d)(?:,? (?<year>\d{4})\b)?`,
    String.raw`\b(?<day2>\d{1,2})(?:st|nd|rd|th)? (?:of )?(?<month2>${MONTHS.join("|")})[a-z]*\b(?:,? (?<year2>\d{4})\b)?`,
    String.raw`\b(?<year3>\d{4})-(?<month3>\d{2})-(?<day3>\d{2})\b`,
    String.raw`\b(?<first>\d{1,2})/(?<second>\d{1,2})(?:/(?<year4>\d{4}|\d{2}))?\b`,
  ].join("|"),
  "gi",
);
const TIME =
  /\b(?:(?<hour>\d{1,2})(?::(?<minute>\d{2}))? ?(?<half>am|pm)|(?<hour24>[01]?\d|2[0-3]):(?<minute24>\d{2}))\b/i;
const ZONE =
  /\b(?:(?<region>[ECMP])[SD]?T|(?<named>[Ee]astern|[Cc]entral|[Mm]ountain|[Pp]acific)(?: (?:[Ss]tandard|[Dd]aylight))?(?: [Tt]ime)?|UTC|GMT)\b/;
const REGIONS: Record<string, string> = {
  e: "America/New_York",
  c: "America/Chicago",
  m: "America/Denver",
  p: "America/Los_Angeles",
};

// Between "by" and the date there is nothing but a time, a weekday and filler.
const FILLER = new RegExp(
  [
    TIME.source.replace(/\?<\w+>/g, "?:"),
    ZONE.source.replace(/\?<\w+>/g, "?:"),
    SPAN,
    String.raw`\b(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?\b`,
    String.raw`\b(?:on|the|is|at|in|of|date|by|end|eod|midnight|local|time|day)\b`,
    String.raw`[\s:,()–-]`,
  ].join("|"),
  "gi",
);
const BY = /\b(?:by|before|until|till|no later than|closes?|closing)\b/gi;
const DUE = /\b(?:due|deadline|expires?|expiring|expiration)\b/gi;

function calendarDay(
  { groups = {} }: RegExpMatchArray,
  receivedAt: Date,
): string | null {
  const monthName = (groups.month ?? groups.month2)?.toLowerCase();
  let month = monthName
    ? MONTHS.indexOf(monthName) + 1
    : Number(groups.month3 ?? 0);
  let day = Number(groups.day ?? groups.day2 ?? groups.day3 ?? 0);
  if (groups.first) {
    const [first, second] = [Number(groups.first), Number(groups.second)];
    // 3/4 is March or April depending on who wrote it.
    if (first <= 12 && second <= 12 && first !== second) return null;
    [month, day] = first > 12 ? [second, first] : [first, second];
  }
  const written = groups.year ?? groups.year2 ?? groups.year3 ?? groups.year4;
  const thisYear = receivedAt.getUTCFullYear();
  const years = written
    ? [Number(written) + (written.length === 2 ? 2000 : 0)]
    : [thisYear, thisYear + 1];
  for (const year of years) {
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) continue;
    const ahead = date.getTime() - receivedAt.getTime();
    // A day behind in UTC can still be today for the sender.
    if (ahead > -2 * DAY_MS && ahead < MAX_DAYS_AHEAD * DAY_MS) {
      return date.toISOString().slice(0, 10);
    }
  }
  return null;
}

/** The moment a clock in the zone shows this time on this day. */
function inZone(on: string, minutes: number, timeZone: string): Date {
  const wall = Date.parse(on) + minutes * 60_000;
  const shown = (at: number) => {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-US", {
        timeZone,
        hourCycle: "h23",
        year: "numeric",
        month: "numeric",
        day: "numeric",
        hour: "numeric",
        minute: "numeric",
      })
        .formatToParts(at)
        .map(({ type, value }) => [type, Number(value)]),
    );
    return Date.UTC(
      parts.year!,
      parts.month! - 1,
      parts.day,
      parts.hour,
      parts.minute,
    );
  };
  const guess = wall - (shown(wall) - wall);
  return new Date(guess - (shown(guess) - wall));
}

function statedDue(sentence: string, receivedAt: Date): Due[] {
  return [...sentence.matchAll(DATE)].flatMap((match): Due[] => {
    const before = sentence.slice(0, match.index);
    const due = [...before.matchAll(DUE)].at(-1);
    const by = [...before.matchAll(BY)].at(-1);
    const afterDue = due && before.slice(due.index + due[0].length);
    const afterBy = by && before.slice(by.index + by[0].length);
    const stated =
      (afterDue !== undefined && afterDue.length <= 60) ||
      (afterBy !== undefined &&
        afterBy.replace(FILLER, "") === "" &&
        (TASK.test(sentence) || lastIndex(ACTION, before) >= 0));
    if (!stated || employerActs(before)) return [];

    const on = calendarDay(match, receivedAt);
    if (!on) return [];
    // The time is on either side: "by 5pm PT on May 4", "May 4 at 5pm PT".
    const lead = afterBy ?? afterDue ?? "";
    const tail = sentence.slice(
      match.index + match[0].length,
      match.index + match[0].length + 32,
    );
    const time = TIME.exec(lead) ?? TIME.exec(tail);
    const zone = ZONE.exec(lead) ?? ZONE.exec(tail);
    if (!time?.groups || !zone) return [{ kind: "day", on }];
    const { hour, minute, half, hour24, minute24 } = time.groups;
    const minutes = hour24
      ? Number(hour24) * 60 + Number(minute24)
      : ((Number(hour) % 12) + (half!.toLowerCase() === "pm" ? 12 : 0)) * 60 +
        Number(minute ?? 0);
    const region = (zone.groups?.region ?? zone.groups?.named)
      ?.charAt(0)
      .toLowerCase();
    const at = inZone(on, minutes, region ? REGIONS[region]! : "UTC");
    return at > receivedAt ? [{ kind: "time", at: at.toISOString() }] : [];
  });
}

/**
 * When an assessment email says it is due: a stated date before one counted
 * from its arrival, and the soonest of several. Null when it doesn't say, or
 * says it in a way that could mean something else.
 */
export function extractDeadline(
  email: Pick<EmailContent, "subject" | "body">,
  receivedAt: Date,
): Due | null {
  const text = sentences(email);
  const soonest = (found: Due[]) =>
    found.sort((a, b) => +dueMoment(a) - +dueMoment(b))[0] ?? null;
  return (
    soonest(text.flatMap((sentence) => statedDue(sentence, receivedAt))) ??
    soonest(text.flatMap((sentence) => countedDue(sentence, receivedAt)))
  );
}
