import type { IndexedMessage } from './message-index.ts';

export type ChangeGroup = 'news' | 'owner';
export type FieldChange = { readonly field: string; readonly before: string; readonly after: string };

// One row of `changes.jsonl`. News is what other people did, to triage and plan. Owner changes go to the learn loop.
export type MailChange = {
  readonly source: 'mail';
  readonly group: ChangeGroup;
  readonly kind: 'new' | 'changed' | 'removed';
  readonly key: string;
  readonly at: string;
  readonly from: string;
  readonly subject: string;
  readonly folder: string;
  readonly note: string;
  readonly changes: ReadonlyArray<FieldChange>;
};
export type FileChange = { readonly source: 'file'; readonly group: 'news'; readonly kind: 'changed'; readonly path: string; readonly at: string };
// A file that a script plugin wrote in its output folder after the cursor: news of that plugin. `path` is from the output folder.
export type PluginChange = { readonly source: 'plugin'; readonly group: 'news'; readonly kind: 'changed'; readonly plugin: string; readonly path: string; readonly at: string };
export type Change = MailChange | FileChange | PluginChange;

const WATCHED = ['folder', 'flag', 'categories', 'importance'] as const;
const OWNER_DIRECTIONS: ReadonlySet<string> = new Set(['sent', 'draft']);

const valueOf = (message: IndexedMessage, field: (typeof WATCHED)[number]): string => [message[field]].flat().join(', ');

const fieldChanges = (before: IndexedMessage, after: IndexedMessage): ReadonlyArray<FieldChange> =>
  WATCHED.flatMap((field) => (valueOf(before, field) === valueOf(after, field) ? [] : { field, before: valueOf(before, field), after: valueOf(after, field) }));

const mailChange = (message: IndexedMessage, kind: MailChange['kind'], group: ChangeGroup, changes: ReadonlyArray<FieldChange> = []): MailChange => ({
  source: 'mail',
  group,
  kind,
  key: message.key,
  at: message.utc,
  from: message.from,
  subject: message.subject,
  folder: message.folder,
  note: message.note,
  changes,
});

// A new message from another person is news. A message that the owner sent or saved, and each move,
// flag, category or removal (the owner or the rules of the mailbox did it), is an owner change.
const nowChange = (was: IndexedMessage | undefined, message: IndexedMessage): ReadonlyArray<MailChange> => {
  if (was === undefined) return [mailChange(message, 'new', OWNER_DIRECTIONS.has(message.direction) ? 'owner' : 'news')];
  const changes = fieldChanges(was, message);
  return changes.length === 0 ? [] : [mailChange(message, 'changed', 'owner', changes)];
};

// The messages of the snapshot that are no longer in the index. With a prune limit (`prunedBefore`, a time), a removed
// message older than the limit was pruned by decant: it is not a change of the owner.
const removedOf = (
  snapshot: ReadonlyArray<IndexedMessage>,
  index: ReadonlyArray<IndexedMessage>,
  prunedBefore: number | undefined
): { readonly removed: ReadonlyArray<IndexedMessage>; readonly pruned: number } => {
  const now = new Set(index.map((message) => message.key));
  const gone = snapshot.filter((message) => !now.has(message.key));
  const removed = prunedBefore === undefined ? gone : gone.filter((message) => Date.parse(message.utc) >= prunedBefore);
  return { removed, pruned: gone.length - removed.length };
};

export const messageChanges = (
  snapshot: ReadonlyArray<IndexedMessage>,
  index: ReadonlyArray<IndexedMessage>,
  prunedBefore?: number
): { readonly changes: ReadonlyArray<MailChange>; readonly pruned: number } => {
  const before = new Map(snapshot.map((message) => [message.key, message]));
  const { removed, pruned } = removedOf(snapshot, index, prunedBefore);
  return { changes: [...index.flatMap((message) => nowChange(before.get(message.key), message)), ...removed.map((message) => mailChange(message, 'removed', 'owner'))], pruned };
};
