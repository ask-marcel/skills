import type { Change } from './changes.ts';
import { jsonFieldsOf } from './utilities/json-fields.ts';

// One line of `.auto-chef/writes.jsonl`: a write that the skill made (a draft, a move, a task).
// `key` names a message (its `internet_message_id`), `path` a note of the store.
export type OwnWrite = { readonly at: number; readonly key: unknown; readonly path: unknown };

// The time of one line of the log. A line with no time gives NaN, which is never after a cursor.
export const writeTimeOf = (line: string): number => Date.parse(String(jsonFieldsOf(line).at));

export const parseWriteLog = (text: string): ReadonlyArray<OwnWrite> =>
  text.split('\n').map((line) => {
    const fields = jsonFieldsOf(line);
    return { at: writeTimeOf(line), key: fields.key, path: fields.path };
  });

// A change that a write after the cursor names is the skill's own change: not news, and not an owner change.
export const isOwnChange = (change: Change, writes: ReadonlyArray<OwnWrite>, cursor: number): boolean =>
  writes.some((write) => write.at > cursor && (change.source === 'mail' ? write.key === change.key : write.path === change.path));
