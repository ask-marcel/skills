import type { Change } from '../domain/changes.ts';
import type { PluginChange } from '../domain/changes.ts';
import { messageChanges } from '../domain/changes.ts';
import type { PluginOutput } from '../domain/plugin-outputs.ts';
import { pluginChanges } from '../domain/plugin-outputs.ts';
import type { Result } from '../domain/result.ts';
import { err, ok } from '../domain/result.ts';
import type { RunState } from '../domain/run-state.ts';
import { fileChanges } from '../domain/store-files.ts';
import type { OwnWrite } from '../domain/write-log.ts';
import { isOwnChange, parseWriteLog } from '../domain/write-log.ts';
import type { Files } from './ports/files.ts';
import type { StepError } from './ports/step-error.ts';
import type { MessageIndex, Store } from './ports/store.ts';

// `pruned`: the mails that left the index because decant pruned them, counted and left out of the changes.
export type Found = { readonly since: string; readonly changes: ReadonlyArray<Change>; readonly ownWrites: number; readonly pruned: number };
export type StoreAccess = { readonly files: Files; readonly store: Store; readonly home: string; readonly storeFolder: string };

// An output folder that is not there, or that cannot be listed, has no news.
const outputChanges = async (access: StoreAccess, outputs: ReadonlyArray<PluginOutput>, cursor: number): Promise<ReadonlyArray<PluginChange>> => {
  const listed = await Promise.all(outputs.map(async (output) => ({ output, files: await access.store.listFiles(output.folder) })));
  return listed.flatMap(({ output, files }) => (files.ok ? pluginChanges(output, files.value, cursor) : []));
};

export const readIndex = async (access: StoreAccess, path: string, step: string, what: string): Promise<Result<MessageIndex, StepError>> => {
  const index = await access.store.readMessageIndex(path);
  return index.ok ? index : err({ step, cause: index.error.kind, message: `${what} (${index.error.message})` });
};

// The write log of the skill. No log yet: no write to leave out.
const readWrites = async (access: StoreAccess): Promise<ReadonlyArray<OwnWrite>> => {
  const text = await access.files.readText(`${access.home}/writes.jsonl`);
  return parseWriteLog(text.ok ? text.value : '');
};

// Every change after the cursor, with no cap: after a holiday the digest is longer, and nothing is left out.
// The changes that the skill made itself are left out and counted.
export const findChanges = async (
  access: StoreAccess,
  state: RunState,
  index: MessageIndex,
  outputs: ReadonlyArray<PluginOutput>,
  prunedBefore: number | undefined
): Promise<Result<Found, StepError>> => {
  const snapshot = await readIndex(access, `${access.home}/${state.snapshot}`, 'readSnapshot', 'no snapshot of the last run');
  if (!snapshot.ok) return snapshot;
  const files = await access.store.listFiles(access.storeFolder);
  if (!files.ok) return err({ step: 'listStoreFiles', cause: files.error.kind, message: files.error.message });
  const cursor = Date.parse(state.cursor);
  const writes = await readWrites(access);
  const mail = messageChanges(snapshot.value.messages, index.messages, prunedBefore);
  const all = [...mail.changes, ...fileChanges(files.value, cursor), ...(await outputChanges(access, outputs, cursor))];
  const changes = all.filter((change) => !isOwnChange(change, writes, cursor));
  return ok({ since: state.cursor, changes, ownWrites: all.length - changes.length, pruned: mail.pruned });
};
