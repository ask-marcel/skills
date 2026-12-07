import type { NoAccessFile, SourceReport, UnreadItem } from '../domain/access-report.ts';
import { readAccessReport } from '../domain/access-report.ts';
import type { Files } from './ports/files.ts';
import type { Store, StoreFile } from './ports/store.ts';

// The shared files that gave "access denied" to decant since the last run, and what the program could not read.
export type NoAccess = { readonly files: ReadonlyArray<NoAccessFile>; readonly unread: ReadonlyArray<UnreadItem> };

export type NoAccessDeps = { readonly files: Files; readonly store: Store; readonly storeFolder: string };

const REPORT = '/_sync-report.md';

// A source report is `<source folder>/_sync-report.md`. The top report shows only the last sync, so it is not read.
// An archive and a dot folder hold no source.
const sourceOf = (file: StoreFile): string | undefined => {
  if (!file.path.endsWith(REPORT)) return undefined;
  const source = file.path.slice(0, -REPORT.length);
  return source.split('/').some((part) => part === '_archive' || part.startsWith('.')) ? undefined : source;
};

// A report that did not change after the cursor has no sync after it.
const reportsOf = (files: ReadonlyArray<StoreFile>, after: number | undefined): ReadonlyArray<SourceReport> =>
  files
    .filter((file) => after === undefined || Date.parse(file.modifiedAt) > after)
    .map((file) => ({ path: file.path, source: sourceOf(file) }))
    .filter((report): report is SourceReport => report.source !== undefined)
    .toSorted((one, other) => one.path.localeCompare(other.path));

// decant does not try each failed file again, so each sync since the last run is read, not only the newest one.
// Nothing here stops the run: a store or a report that cannot be read is an unread item. The cursor is the one of the
// last run, or nothing at the first run.
export const findNoAccess = async (deps: NoAccessDeps, cursor: string | undefined): Promise<NoAccess> => {
  const listed = await deps.store.listFiles(deps.storeFolder);
  if (!listed.ok) return { files: [], unread: [{ report: deps.storeFolder, why: `the store cannot be listed: ${listed.error.kind}: ${listed.error.message}` }] };
  const after = cursor === undefined ? undefined : Date.parse(cursor);
  const files: NoAccessFile[] = [];
  const unread: UnreadItem[] = [];
  for (const report of reportsOf(listed.value, after)) {
    const text = await deps.files.readText(`${deps.storeFolder}/${report.path}`);
    if (!text.ok) {
      unread.push({ report: report.path, why: `the report cannot be read: ${text.error.kind}: ${text.error.message}` });
      continue;
    }
    const reading = readAccessReport(report, text.value, after);
    files.push(...reading.files);
    unread.push(...reading.unread);
  }
  return { files, unread };
};
