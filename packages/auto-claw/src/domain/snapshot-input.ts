import type { Result } from './result.ts';
import { err, ok } from './result.ts';
import { jsonFieldsOf } from './utilities/json-fields.ts';

// What the run proposed, as the skill gives it to `snapshot`. The text of a draft has no context box and no signature.
export type DraftShot = {
  readonly id: string;
  readonly internetMessageId: string;
  readonly subject: string;
  readonly to: ReadonlyArray<string>;
  readonly cc: ReadonlyArray<string>;
  readonly text: string;
};
export type MoveShot = { readonly key: string; readonly subject: string; readonly folder: string };
export type SnapshotInput = { readonly signature: string; readonly drafts: ReadonlyArray<DraftShot>; readonly moves: ReadonlyArray<MoveShot> };

type Fields = Readonly<Record<string, unknown>>;

const isText = (value: unknown): value is string => typeof value === 'string';
const isTextList = (value: unknown): value is ReadonlyArray<string> => Array.isArray(value) && value.every((item) => isText(item));
const fieldsOf = (value: unknown): Fields => new Object(value) as Fields;

export const draftOf = (value: unknown): DraftShot | undefined => {
  const { id, internetMessageId, subject, to, cc, text } = fieldsOf(value);
  const valid = [id, internetMessageId, subject, text].every((field) => isText(field)) && isTextList(to) && isTextList(cc);
  return valid ? ({ id, internetMessageId, subject, to, cc, text } as DraftShot) : undefined;
};

export const moveOf = (value: unknown): MoveShot | undefined => {
  const { key, subject, folder } = fieldsOf(value);
  return [key, subject, folder].every((field) => isText(field)) ? ({ key, subject, folder } as MoveShot) : undefined;
};

// The moves file of a snapshot holds a list: it is read as the field of an object around it. A bad text gives no move.
export const movesOf = (text: string): ReadonlyArray<MoveShot> => {
  const moves = jsonFieldsOf(`{"moves":${text}}`).moves;
  return Array.isArray(moves) ? moves.flatMap((raw) => moveOf(raw) ?? []) : [];
};

// Each item of a list must be valid: one bad draft refuses the input, so that the snapshot is never partial.
const listOf = <T>(value: unknown, item: (raw: unknown) => T | undefined): ReadonlyArray<T | undefined> | undefined =>
  Array.isArray(value) ? value.map((raw) => item(raw)) : undefined;

const allValid = <T>(items: ReadonlyArray<T | undefined>): items is ReadonlyArray<T> => items.every((item) => item !== undefined);

export const parseSnapshotInput = (text: string): Result<SnapshotInput, { readonly message: string }> => {
  const fields = jsonFieldsOf(text);
  const drafts = listOf(fields.drafts, draftOf);
  if (drafts === undefined) return err({ message: 'no drafts list' });
  if (!allValid(drafts)) return err({ message: 'a draft needs id, internetMessageId, subject, to, cc and text' });
  const moves = listOf(fields.moves, moveOf);
  if (moves === undefined) return err({ message: 'no moves list' });
  if (!allValid(moves)) return err({ message: 'a move needs key, subject and folder' });
  return isText(fields.signature) ? ok({ signature: fields.signature, drafts, moves }) : err({ message: 'no signature' });
};

// The file of a draft: the hex of the last 12 characters of its id. Windows file names ignore the case, and two ids can differ only by case.
export const draftFileName = (id: string): string => `${[...new TextEncoder().encode(id.slice(-12))].map((byte) => byte.toString(16).padStart(2, '0')).join('')}.json`;
