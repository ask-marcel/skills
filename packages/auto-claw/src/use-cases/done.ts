import type { CollectRecord } from '../domain/collect-record.ts';
import type { Result } from '../domain/result.ts';
import { err, ok } from '../domain/result.ts';
import type { RunState } from '../domain/run-state.ts';
import { runStamp } from '../domain/run-stamp.ts';
import type { Files } from './ports/files.ts';
import type { Logger } from './ports/logger.ts';
import type { StepError } from './ports/step-error.ts';
import type { Collected } from './read-collect.ts';
import { readCollect } from './read-collect.ts';
import { readRunState } from './read-run-state.ts';
import { writeFiles } from './write-files.ts';

// `moved`: the cursor moved to the start of the collect. Not moved: a store sync was running at collect, the cursor
// stays where it was (null before the first run), and the next run reads the same changes again.
export type DoneSummary =
  | {
      readonly moved: true;
      readonly cursor: string;
      // Null on the first run: there was no cursor before.
      readonly previousCursor: string | null;
      readonly snapshot: string;
      readonly collectFile: string;
      readonly stateFile: string;
    }
  | { readonly moved: false; readonly cursor: string | null; readonly previousCursor: string | null; readonly reason: string };

const KEPT = 'a store sync was running at collect: the cursor stays, and the next run reads these changes again';

export type DoneDeps = { readonly files: Files; readonly logger: Logger; readonly home: string; readonly storeFolder: string };

// Takes the path of the JSON that `collect` printed.
export type Done = (collectFile: string) => Promise<Result<DoneSummary, StepError>>;

const refuse = (cause: string, message: string): Result<never, StepError> => err({ step: 'done', cause, message });

// The cursor moves only after a collect that updated the store, and never back.
const checkMove = (record: CollectRecord, state: RunState | undefined): Result<undefined, StepError> => {
  if (!record.ok) return refuse('store-not-updated', 'the store was not updated: sign in again, then run collect');
  if (state !== undefined && Date.parse(record.startedAt) < Date.parse(state.cursor))
    return refuse('old-collect', `the collect started at ${record.startedAt}, before the cursor ${state.cursor}: the cursor never moves back`);
  return ok(undefined);
};

const close = async (deps: DoneDeps, collected: Collected, state: RunState | undefined): Promise<Result<DoneSummary, StepError>> => {
  const index = await deps.files.readText(`${deps.storeFolder}/Mailbox/_meta/messages.jsonl`);
  if (!index.ok) return err({ step: 'copySnapshot', cause: index.error.kind, message: index.error.message });
  const stamp = runStamp(new Date(collected.record.startedAt));
  const summary = { moved: true as const, cursor: collected.record.startedAt, previousCursor: state?.cursor ?? null, snapshot: `state/messages-${stamp}.jsonl` };
  const paths = { collectFile: `${deps.home}/runs/${stamp}/collect.json`, stateFile: `${deps.home}/state.json` };
  const stateText = `${JSON.stringify({ cursor: summary.cursor, snapshot: summary.snapshot }, undefined, 2)}\n`;
  // The state file is written last: a stop before it leaves the old cursor with its old snapshot.
  const written = await writeFiles(deps.files, 'writeRun', [
    [`${deps.home}/${summary.snapshot}`, index.value],
    [paths.collectFile, collected.text],
    [paths.stateFile, stateText],
  ]);
  if (!written.ok) return written;
  deps.logger.info('run.done', { firstRun: state === undefined });
  return ok({ ...summary, ...paths });
};

export const createDone =
  (deps: DoneDeps): Done =>
  async (collectFile) => {
    const collected = await readCollect(deps.files, collectFile);
    if (!collected.ok) return collected;
    const state = await readRunState(deps.files, deps.home);
    if (!state.ok) return state;
    if (collected.value.record.storeBusy) {
      deps.logger.info('run.kept', { reason: 'store-busy' });
      const cursor = state.value?.cursor ?? null;
      return ok({ moved: false, cursor, previousCursor: cursor, reason: KEPT });
    }
    const move = checkMove(collected.value.record, state.value);
    return move.ok ? close(deps, collected.value, state.value) : move;
  };
