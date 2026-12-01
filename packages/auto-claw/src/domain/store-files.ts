import type { FileChange } from './changes.ts';

// The mail comes from the message index, so the notes of `Mailbox/` are not read as files. The
// archive, the indexes, the inline pictures, the report and the dot files are not news.
const SKIPPED_FOLDERS: ReadonlySet<string> = new Set(['_archive', '_meta', '_inline']);
const SKIPPED_NAMES: ReadonlySet<string> = new Set(['_sync-report.md', '_index.md']);

const isNote = (path: string): boolean => {
  const parts = path.split('/');
  const skipped = parts.some((part) => SKIPPED_FOLDERS.has(part) || part.startsWith('.'));
  return path.endsWith('.md') && parts[0] !== 'Mailbox' && !skipped && !SKIPPED_NAMES.has(path.slice(path.lastIndexOf('/') + 1));
};

// A note of the store that changed after the cursor is news. decant writes a note again when its item changes.
export const fileChanges = (files: ReadonlyArray<{ readonly path: string; readonly modifiedAt: string }>, cursor: number): ReadonlyArray<FileChange> =>
  files.flatMap(({ path, modifiedAt }) => (isNote(path) && Date.parse(modifiedAt) > cursor ? { source: 'file', group: 'news', kind: 'changed', path, at: modifiedAt } : []));
