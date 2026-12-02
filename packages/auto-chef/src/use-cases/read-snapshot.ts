import type { Result } from '../domain/result.ts';
import { err, ok } from '../domain/result.ts';
import type { DraftShot, MoveShot } from '../domain/snapshot-input.ts';
import { draftOf, movesOf } from '../domain/snapshot-input.ts';
import { jsonFieldsOf } from '../domain/utilities/json-fields.ts';
import type { Files } from './ports/files.ts';
import type { StepError } from './ports/step-error.ts';

// The snapshot of an earlier run, as `diff` reads it.
export type LastSnapshot = {
  readonly stamp: string;
  readonly folder: string;
  readonly signature: string;
  readonly takenAt: number;
  readonly drafts: ReadonlyArray<DraftShot>;
  readonly moves: ReadonlyArray<MoveShot>;
};

const DRAFT_FILE = /^[\da-f]+\.json$/;

// The newest snapshot folder before the current run. A snapshot of this run is not "last".
const lastStamp = async (files: Files, root: string, stamp: string): Promise<Result<string | undefined, StepError>> => {
  const entries = await files.listEntries(root);
  if (!entries.ok) return entries.error.kind === 'not-found' ? ok(undefined) : err({ step: 'readSnapshot', cause: entries.error.kind, message: entries.error.message });
  const earlier = entries.value.map((entry) => entry.name).filter((name) => name < stamp);
  return ok(earlier.toSorted((left, right) => left.localeCompare(right)).at(-1));
};

// A file that is not there, or that is not JSON, gives no fields.
const fieldsAt = async (files: Files, path: string): Promise<Readonly<Record<string, unknown>>> => {
  const text = await files.readText(path);
  return text.ok ? jsonFieldsOf(text.value) : {};
};

// A draft file that cannot be read as a draft is left out: it has no text to compare.
const draftsIn = async (files: Files, folder: string): Promise<ReadonlyArray<DraftShot>> => {
  const names = await files.listFileNames(folder);
  const drafts = await Promise.all((names.ok ? names.value : []).filter((name) => DRAFT_FILE.test(name)).map(async (name) => fieldsAt(files, `${folder}/${name}`)));
  return drafts.flatMap((raw) => draftOf(raw) ?? []);
};

const movesIn = async (files: Files, folder: string): Promise<ReadonlyArray<MoveShot>> => {
  const text = await files.readText(`${folder}/moves.json`);
  return text.ok ? movesOf(text.value) : [];
};

export const readLastSnapshot = async (files: Files, home: string, stamp: string): Promise<Result<LastSnapshot | undefined, StepError>> => {
  const root = `${home}/learn/snapshots`;
  const last = await lastStamp(files, root, stamp);
  if (!last.ok || last.value === undefined) return last.ok ? ok(undefined) : last;
  const folder = `${root}/${last.value}`;
  const meta = await fieldsAt(files, `${folder}/meta.json`);
  return ok({
    stamp: last.value,
    folder,
    signature: String(meta.signature ?? ''),
    takenAt: Date.parse(String(meta.takenAt)),
    drafts: await draftsIn(files, folder),
    moves: await movesIn(files, folder),
  });
};
