// One shared file that gave "access denied" to decant. The report line has no link and no person: the skill finds them.
export type NoAccessFile = { readonly source: string; readonly place: string; readonly date: string; readonly file: string };

// A line, or a report, that the program could not read. It is named, not dropped, so that a change of the decant
// format shows in the plan.
export type UnreadItem = { readonly report: string; readonly line?: string; readonly why: string };

export type ReportReading = { readonly files: ReadonlyArray<NoAccessFile>; readonly unread: ReadonlyArray<UnreadItem> };

// The report of one source folder of the store: its path from the store, and the source, which is its folder.
export type SourceReport = { readonly path: string; readonly source: string };

const DENIED = 'accessDenied';
// decant writes the time of each sync with `toISOString`.
const SECTION = /^## (\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z)$/;
// `- <place>/<YYYY-MM-DD>: <file name>: accessDenied: <message>`. The place ends at the last date, and the file name
// at the last `: accessDenied`.
const LINE = /^- (.+)\/(\d{4}-\d{2}-\d{2}): (.+): accessDenied(?:: .*)?$/;
const NO_TIME = 'the section has no sync time, so the program cannot tell if it is new';
const NOT_IN_FORM = `not in the form - <place>/<YYYY-MM-DD>: <file>: ${DENIED}`;

// `new`: a sync after the cursor. `old`: a sync at or before it. `unknown`: no sync time (before the first section, or
// a heading that is not a time).
type Section = 'new' | 'old' | 'unknown';

const sectionOf = (line: string, after: number | undefined, current: Section): Section => {
  if (!line.startsWith('## ')) return current;
  const time = SECTION.exec(line)?.[1];
  if (time === undefined) return 'unknown';
  return after === undefined || Date.parse(time) > after ? 'new' : 'old';
};

// Each line with `accessDenied` in a sync after the cursor (each sync at the first run, with no cursor) is a file or an
// unread item, under each heading of the report. The same file in more than one sync is one file.
export const readAccessReport = (report: SourceReport, text: string, after: number | undefined): ReportReading => {
  const files = new Map<string, NoAccessFile>();
  const unread: UnreadItem[] = [];
  let section: Section = 'unknown';
  for (const line of text.split(/\r?\n/)) {
    section = sectionOf(line, after, section);
    if (section === 'old' || !line.includes(DENIED)) continue;
    if (section === 'unknown') {
      unread.push({ report: report.path, line, why: NO_TIME });
      continue;
    }
    const parts = LINE.exec(line);
    if (parts === null) unread.push({ report: report.path, line, why: NOT_IN_FORM });
    else {
      const [, place = '', date = '', file = ''] = parts;
      files.set(JSON.stringify([place, date, file]), { source: report.source, place, date, file });
    }
  }
  return { files: files.values().toArray(), unread };
};
