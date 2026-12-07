// The parts of the old week file that a new run keeps: the "Made" stamp, the days before today, and the notes of
// the owner. All else in the file is a view of the data, and the run writes it again.

export type PlanParts = { readonly made: string | null; readonly pastDays: ReadonlyArray<string>; readonly notes: string | null };

const NOTES_HEADING = '## Your notes';
const DAY_HEADING = /^## (?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday) (\d{4}-\d{2}-\d{2})\b/;
const MADE_LINE = /^- Made: (.+?) · Updated:/;
const PLAN_NAME = /^auto-chef-plan-\d{4}-\d{2}-\d{2}\.md$/;

// The sections before the notes, each from its `## ` line up to the next one.
const sectionsOf = (lines: ReadonlyArray<string>): ReadonlyArray<ReadonlyArray<string>> =>
  lines.reduce<Array<Array<string>>>((sections, line) => {
    if (line.startsWith('## ')) sections.push([line]);
    else sections.at(-1)?.push(line);
    return sections;
  }, []);

const madeOf = (lines: ReadonlyArray<string>): string | null => {
  const found = lines.map((line) => MADE_LINE.exec(line)).find((match) => match !== null);
  return found?.[1] ?? null;
};

export const planPartsOf = (text: string, today: string): PlanParts => {
  const lines = text.split(/\r?\n/);
  const notesAt = lines.indexOf(NOTES_HEADING);
  const notes =
    notesAt === -1
      ? ''
      : lines
          .slice(notesAt + 1)
          .join('\n')
          .trim();
  const before = notesAt === -1 ? lines : lines.slice(0, notesAt);
  const pastDays = sectionsOf(before)
    .filter((section) => (DAY_HEADING.exec(section[0] ?? '')?.[1] ?? today) < today)
    .map((section) => section.join('\n').trimEnd());
  return { made: madeOf(before), pastDays, notes: notes === '' ? null : notes };
};

export const planFileName = (weekStart: string): string => `auto-chef-plan-${weekStart}.md`;

// The latest week file before this week, among the names of the workspace folder.
export const previousPlanName = (names: ReadonlyArray<string>, weekStart: string): string | undefined =>
  names
    .filter((name) => PLAN_NAME.test(name) && name < planFileName(weekStart))
    .toSorted((a, b) => a.localeCompare(b))
    .at(-1);

// The line that the old week file gets when the first plan of a new week starts.
export const nextWeekLine = (weekStart: string): string => `Next week: [${planFileName(weekStart)}](${planFileName(weekStart)})`;
