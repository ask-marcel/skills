import { describe, expect, it } from 'bun:test';
import { createFilesFake } from '../test-helpers/files-fake.ts';
import type { FilesFakeSeed } from '../test-helpers/files-fake.ts';
import { createStoreFake } from '../test-helpers/store-fake.ts';
import type { StoreFakeSeed } from '../test-helpers/store-fake.ts';
import type { NoAccess } from './no-access.ts';
import { findNoAccess } from './no-access.ts';

const STORE = 'work/.auto-chef/store';
const CURSOR = '2026-12-02T08:00:00.000Z';
const BEFORE = '2026-12-01T09:00:00.000Z';
const AFTER = '2026-12-03T09:00:00.000Z';
const LATER = '2026-12-04T09:00:00.000Z';
const CHATS = 'Chats/_sync-report.md';
// The first run has no cursor.
const FIRST_RUN = null;

const denied = (place: string, date: string, file: string): string => `- ${place}/${date}: ${file}: accessDenied: Access denied`;
const PLAN = denied('Project chat', '2026-12-03', 'plan.xlsx');
const COSTS = denied('Budget chat', '2026-12-02', 'costs.pdf');
const WHOLE_CHAT = '- Project chat: its messages could not be read: accessDenied: Access denied';
const NOT_IN_FORM = 'not in the form - <place>/<YYYY-MM-DD>: <file>: accessDenied';
const NO_TIME = 'the section has no sync time, so the program cannot tell if it is new';
const PLAN_ENTRY = { source: 'Chats', place: 'Project chat', date: '2026-12-03', file: 'plan.xlsx' };

// A decant report: the title, then one section for each sync, the newest first.
const reportOf = (source: string, ...sections: ReadonlyArray<string>): string => [`# What did not reach the knowledge base: ${source}`, '', ...sections].join('\n');
const sectionOf = (at: string, ...lists: ReadonlyArray<string>): string => [`## ${at}`, '', '1 converted, 0 moved, 0 archived, 0 skipped, 1 failed.', ...lists, ''].join('\n');
const failed = (...lines: ReadonlyArray<string>): string => ['', 'Failed, and will be tried again on the next run:', ...lines].join('\n');
const givenUp = (...lines: ReadonlyArray<string>): string => ['', 'Failed 3 times, and will not be tried again unless the file changes:', ...lines].join('\n');
const leftInPlace = (...lines: ReadonlyArray<string>): string => ['', 'Left in place, nothing was written for these:', ...lines].join('\n');
// A report with one sync after the cursor and one failed line.
const oneSync = (source: string, line: string): string => reportOf(source, sectionOf(AFTER, failed(line)));

const reportFile = (path: string, modifiedAt: string = LATER): { readonly path: string; readonly modifiedAt: string } => ({ path, modifiedAt });

const find = async (texts: Readonly<Record<string, string>>, store: StoreFakeSeed, cursor: string | null = CURSOR, files: FilesFakeSeed = {}): Promise<NoAccess> => {
  const seeded = Object.fromEntries(Object.entries(texts).map(([path, text]) => [`${STORE}/${path}`, text]));
  return findNoAccess({ files: createFilesFake({ ...files, texts: seeded }), store: createStoreFake(store), storeFolder: STORE }, cursor ?? undefined);
};

describe('listing the files with no access from the decant reports', () => {
  it('a file with no access in a sync after the last run is one entry with its source, place, date and file name, under both failure headings', async () => {
    const movie = '- Project chat/2026-12-03: movie.mp4: a .mp4 file, which this tool does not read';
    const busy = '- Project chat/2026-12-03: notes.docx: write-failed: EBUSY';
    const text = reportOf('Chats', sectionOf(AFTER, leftInPlace(movie), failed(PLAN, busy), givenUp(COSTS)));

    const found = await find({ [CHATS]: text }, { files: [reportFile(CHATS)] });

    expect(found).toEqual({ files: [PLAN_ENTRY, { source: 'Chats', place: 'Budget chat', date: '2026-12-02', file: 'costs.pdf' }], unread: [] });
  });

  it('a sync at or before the last run does not count, and at the first run, with no cursor, each sync counts', async () => {
    const atCursor = denied('Project chat', '2026-12-02', 'at-cursor.xlsx');
    const older = denied('Project chat', '2026-12-01', 'old.xlsx');
    const text = reportOf('Chats', sectionOf(AFTER, failed(PLAN)), sectionOf(CURSOR, failed(atCursor)), sectionOf(BEFORE, failed(older, WHOLE_CHAT)));

    const since = await find({ [CHATS]: text }, { files: [reportFile(CHATS)] });
    const first = await find({ [CHATS]: text }, { files: [reportFile(CHATS)] }, FIRST_RUN);

    expect(since).toEqual({ files: [PLAN_ENTRY], unread: [] });
    expect(first.files.map((entry) => entry.file)).toEqual(['plan.xlsx', 'at-cursor.xlsx', 'old.xlsx']);
    expect(first.unread).toEqual([{ report: CHATS, line: WHOLE_CHAT, why: NOT_IN_FORM }]);
  });

  it('one file in more than one sync, or two times in one sync, is one entry', async () => {
    const nextDay = denied('Project chat', '2026-12-04', 'plan.xlsx');
    const text = reportOf('Chats', sectionOf(LATER, failed(PLAN, PLAN)), sectionOf(AFTER, failed(PLAN, nextDay)));

    const found = await find({ [CHATS]: text }, { files: [reportFile(CHATS)] });

    expect(found.files).toEqual([PLAN_ENTRY, { ...PLAN_ENTRY, date: '2026-12-04' }]);
  });

  it('the place ends at the last date, and a file name can hold a colon; Windows line ends read the same', async () => {
    const colon = denied('Team/General', '2026-12-03', 'notes: draft.docx');
    const short = '- Project chat/2026-12-03: plan.xlsx: accessDenied';
    const text = reportOf('Chats', sectionOf(AFTER, failed(colon, short))).replaceAll('\n', '\r\n');

    const found = await find({ [CHATS]: text }, { files: [reportFile(CHATS)] });

    expect(found).toEqual({ files: [{ source: 'Chats', place: 'Team/General', date: '2026-12-03', file: 'notes: draft.docx' }, PLAN_ENTRY], unread: [] });
  });

  it('a line with accessDenied that the program cannot read is named with its report, its text and why, and is not dropped', async () => {
    const beforeAnySync = denied('Project chat', '2026-12-03', 'before-any-sync.xlsx');
    const noTime = denied('Project chat', '2026-12-03', 'no-time.xlsx');
    const noColon = '- plan.xlsx accessDenied';
    const text = [beforeAnySync, reportOf('Chats', sectionOf('yesterday', failed(noTime)), sectionOf(AFTER, failed(WHOLE_CHAT, noColon, PLAN)))].join('\n');

    const found = await find({ [CHATS]: text }, { files: [reportFile(CHATS)] });

    expect(found).toEqual({
      files: [PLAN_ENTRY],
      unread: [
        { report: CHATS, line: beforeAnySync, why: NO_TIME },
        { report: CHATS, line: noTime, why: NO_TIME },
        { report: CHATS, line: WHOLE_CHAT, why: NOT_IN_FORM },
        { report: CHATS, line: noColon, why: NOT_IN_FORM },
      ],
    });
  });

  it('a sync time with no fraction of a second counts; a heading with more text, a line that does not start with "- ", or a word joined to accessDenied is not read', async () => {
    const moreText = denied('Project chat', '2026-12-03', 'more-text.xlsx');
    const notFirst = denied('Project chat', '2026-12-03', 'not-first.xlsx');
    const indented = `text ${denied('Project chat', '2026-12-03', 'indented.xlsx')}`;
    const joined = '- Project chat/2026-12-03: joined.xlsx: accessDeniedSoon';
    const text = reportOf(
      'Chats',
      sectionOf('2026-12-03T09:00:00Z', failed(PLAN)),
      sectionOf(`${AFTER} later`, failed(moreText)),
      sectionOf(`note ## ${AFTER}`, failed(notFirst)),
      sectionOf(AFTER, failed(indented, joined))
    );

    const found = await find({ [CHATS]: text }, { files: [reportFile(CHATS)] });

    expect(found).toEqual({
      files: [PLAN_ENTRY],
      unread: [
        { report: CHATS, line: moreText, why: NO_TIME },
        { report: CHATS, line: notFirst, why: NO_TIME },
        { report: CHATS, line: indented, why: NOT_IN_FORM },
        { report: CHATS, line: joined, why: NOT_IN_FORM },
      ],
    });
  });

  it('each source report of the store is read, in a folder of more than one level, and not the top report, an archive, a dot folder or another file', async () => {
    const group = 'Group inboxes/Team inbox/_sync-report.md';
    const texts = {
      [CHATS]: oneSync('Chats', PLAN),
      [group]: oneSync('Team inbox', denied('Inbox', '2026-12-03', 'offer.pdf')),
      '_sync-report.md': oneSync('all', denied('Top', '2026-12-03', 'top.pdf')),
      '_archive/Chats/_sync-report.md': oneSync('Chats', denied('Archive', '2026-12-03', 'archive.pdf')),
      '.cache/_sync-report.md': oneSync('Chats', denied('Dot', '2026-12-03', 'dot.pdf')),
      'Chats/Project chat/2026-12-03.md': failed(denied('Note', '2026-12-03', 'note.pdf')),
    };
    // The store lists the reports in another order: the entries follow the path of the report.
    const files = Object.keys(texts)
      .map((path) => reportFile(path))
      .toReversed();

    const found = await find(texts, { files });

    expect(found.files).toEqual([PLAN_ENTRY, { source: 'Group inboxes/Team inbox', place: 'Inbox', date: '2026-12-03', file: 'offer.pdf' }]);
  });

  it('a report that did not change after the last run is not read, and at the first run each report is read', async () => {
    const texts = { [CHATS]: oneSync('Chats', PLAN) };

    const unchanged = await find(texts, { files: [reportFile(CHATS, CURSOR)] }, CURSOR, { failReadAt: [`${STORE}/${CHATS}`] });
    const first = await find(texts, { files: [reportFile(CHATS, BEFORE)] }, FIRST_RUN);

    expect(unchanged).toEqual({ files: [], unread: [] });
    expect(first).toEqual({ files: [PLAN_ENTRY], unread: [] });
  });

  it('no report and an empty report give no entry and no unread item', async () => {
    expect(await find({}, { files: [reportFile('Chats/Project chat/2026-12-03.md')] })).toEqual({ files: [], unread: [] });
    expect(await find({ [CHATS]: '' }, { files: [reportFile(CHATS)] })).toEqual({ files: [], unread: [] });
  });

  it('a report that cannot be read is named with the cause, and the other reports are read', async () => {
    const mailbox = 'Mailbox/_sync-report.md';
    const texts = { [CHATS]: oneSync('Chats', PLAN), [mailbox]: 'text' };

    const found = await find(texts, { files: [reportFile(mailbox), reportFile(CHATS)] }, CURSOR, { failReadAt: [`${STORE}/${mailbox}`] });

    expect(found).toEqual({ files: [PLAN_ENTRY], unread: [{ report: mailbox, why: `the report cannot be read: read-failed: cannot read ${STORE}/${mailbox}` }] });
  });

  it('a store that cannot be listed is named, and gives no entry', async () => {
    const found = await find({}, { failListWith: { kind: 'read-failed', path: STORE, message: 'busy' } });

    expect(found).toEqual({ files: [], unread: [{ report: STORE, why: 'the store cannot be listed: read-failed: busy' }] });
  });
});
