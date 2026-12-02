import { describe, expect, it } from 'bun:test';
import { createFilesFake } from '../test-helpers/files-fake.ts';
import type { FilesFakeSeed } from '../test-helpers/files-fake.ts';
import { createLoggerFake } from '../test-helpers/logger-fake.ts';
import type { LoggerFake } from '../test-helpers/logger-fake.ts';
import type { Done } from './done.ts';
import { createDone } from './done.ts';

const HOME = 'work/.auto-chef';
const STORE = 'work/.auto-chef/store';
const STATE = `${HOME}/state.json`;
const INDEX = `${STORE}/Mailbox/_meta/messages.jsonl`;
const COLLECT = 'work/collect-output.json';
const STARTED = '2026-11-17T08:00:00.000Z';
const CURSOR = '2026-11-16T08:00:00.000Z';
const SNAPSHOT = 'state/messages-2026-11-17T08-00-00Z.jsonl';
const RUN_COLLECT = `${HOME}/runs/2026-11-17T08-00-00Z/collect.json`;
const INDEX_TEXT = '{"utc":"2026-11-17T07:30:00Z","direction":"received","internet_message_id":"<a2@mail>"}\n';

// The collect ends 20 minutes after its start. A collect of an older version has no end time.
const ENDED = '2026-11-17T08:20:00.000Z';
const collectOf = (ok: boolean, startedAt: string = STARTED): string =>
  JSON.stringify({ ok, startedAt, endedAt: ENDED, sources: [{ source: 'decant', status: ok ? 'done' : 'failed', seconds: 30 }], agentPlugins: [] }, undefined, 2);
const stateOf = (cursor: string): string => `${JSON.stringify({ cursor, snapshot: 'state/messages-2026-11-16T08-00-00Z.jsonl' }, undefined, 2)}\n`;

type Ran = { readonly result: Awaited<ReturnType<Done>>; readonly written: Readonly<Record<string, string>>; readonly logger: LoggerFake };

const run = async (seed: FilesFakeSeed): Promise<Ran> => {
  const files = createFilesFake(seed);
  const logger = createLoggerFake();
  const result = await createDone({ files, logger, home: HOME, storeFolder: STORE })(COLLECT);
  return { result, written: files.written, logger };
};

const refused = (cause: string, message: string): Awaited<ReturnType<Done>> => ({ ok: false, error: { step: 'done', cause, message } });

describe('closing a run', () => {
  it('after a collect with ok true, done moves the cursor to the end of that collect, so that a file that the collect wrote is news one time only, keeps the message index as the snapshot and keeps the collect summary', async () => {
    const { result, written, logger } = await run({ texts: { [COLLECT]: collectOf(true), [STATE]: stateOf(CURSOR), [INDEX]: INDEX_TEXT } });

    expect(result).toEqual({ ok: true, value: { moved: true, cursor: ENDED, previousCursor: CURSOR, snapshot: SNAPSHOT, collectFile: RUN_COLLECT, stateFile: STATE } });
    expect(written).toEqual({
      [`${HOME}/${SNAPSHOT}`]: INDEX_TEXT,
      [RUN_COLLECT]: collectOf(true),
      [STATE]: `${JSON.stringify({ cursor: ENDED, snapshot: SNAPSHOT }, undefined, 2)}\n`,
    });
    expect(Object.keys(written).at(-1)).toBe(STATE);
    expect(logger.calls).toEqual([{ level: 'info', event: 'run.done', meta: { firstRun: false } }]);

    const first = await run({ texts: { [COLLECT]: collectOf(true, '2026-11-17T08:00:00Z'), [INDEX]: INDEX_TEXT } });

    expect(first.result).toEqual({ ok: true, value: { moved: true, cursor: ENDED, previousCursor: null, snapshot: SNAPSHOT, collectFile: RUN_COLLECT, stateFile: STATE } });
    expect(first.logger.calls).toEqual([{ level: 'info', event: 'run.done', meta: { firstRun: true } }]);

    // A collect summary of an older version has no end time: the cursor moves to its start.
    const older = await run({
      texts: { [COLLECT]: JSON.stringify({ ok: true, startedAt: STARTED, sources: [], agentPlugins: [] }), [STATE]: stateOf(CURSOR), [INDEX]: INDEX_TEXT },
    });
    expect(older.result.ok && older.result.value.cursor).toBe(STARTED);
  });

  it('after a collect with ok false, done refuses and the cursor stays, so that the next run reads the same changes again', async () => {
    const { result, written } = await run({ texts: { [COLLECT]: collectOf(false), [STATE]: stateOf(CURSOR), [INDEX]: INDEX_TEXT } });

    expect(result).toEqual(refused('store-not-updated', 'the store was not updated: sign in again, then run collect'));
    expect(written).toEqual({});
  });

  it('after a collect that found the store busy, done keeps the cursor and says so, so that the next run reads the same changes again', async () => {
    const busy = JSON.stringify({
      ok: false,
      startedAt: STARTED,
      storeBusy: true,
      sources: [{ source: 'decant', status: 'busy', seconds: 0, reason: 'a store sync runs' }],
      agentPlugins: [],
    });
    const KEPT = 'a store sync was running at collect: the cursor stays, and the next run reads these changes again';

    const { result, written, logger } = await run({ texts: { [COLLECT]: busy, [STATE]: stateOf(CURSOR), [INDEX]: INDEX_TEXT } });

    expect(result).toEqual({ ok: true, value: { moved: false, cursor: CURSOR, previousCursor: CURSOR, reason: KEPT } });
    expect(written).toEqual({});
    expect(logger.calls).toEqual([{ level: 'info', event: 'run.kept', meta: { reason: 'store-busy' } }]);
    const first = await run({ texts: { [COLLECT]: busy, [INDEX]: INDEX_TEXT } });
    expect(first.result).toEqual({ ok: true, value: { moved: false, cursor: null, previousCursor: null, reason: KEPT } });
  });

  it('when a file of the run cannot be written, done stops with the file error, and the cursor of the last good run stays as it was', async () => {
    const texts = { [COLLECT]: collectOf(true), [STATE]: stateOf(CURSOR), [INDEX]: INDEX_TEXT };

    const noState = await run({ texts, failWriteAt: [STATE] });

    expect(noState.result).toEqual({ ok: false, error: { step: 'writeRun', cause: 'write-failed', message: `cannot write ${STATE}` } });
    expect(Object.keys(noState.written)).toEqual([`${HOME}/${SNAPSHOT}`, RUN_COLLECT]);

    const noSnapshot = await run({ texts, failWriteAt: [`${HOME}/${SNAPSHOT}`] });

    expect(noSnapshot.result).toEqual({ ok: false, error: { step: 'writeRun', cause: 'write-failed', message: `cannot write ${HOME}/${SNAPSHOT}` } });
    expect(noSnapshot.written).toEqual({});
  });

  it('a collect summary that ended before the cursor is refused, so that the cursor never moves back', async () => {
    const later = '2026-11-17T09:00:00.000Z';

    const { result, written } = await run({ texts: { [COLLECT]: collectOf(true), [STATE]: stateOf(later), [INDEX]: INDEX_TEXT } });

    expect(result).toEqual(refused('old-collect', `the collect ended at ${ENDED}, before the cursor ${later}: the cursor never moves back`));
    expect(written).toEqual({});

    const sameCollectAgain = await run({ texts: { [COLLECT]: collectOf(true), [STATE]: stateOf(ENDED), [INDEX]: INDEX_TEXT } });

    expect(sameCollectAgain.result.ok).toBe(true);
  });

  it('a collect file that is not a collect summary is refused with its reason', async () => {
    const refusedWith = async (text: string | undefined): Promise<Awaited<ReturnType<Done>>> => {
      const ran = await run({ texts: text === undefined ? { [INDEX]: INDEX_TEXT } : { [COLLECT]: text, [INDEX]: INDEX_TEXT } });
      return ran.result;
    };
    const invalid = (reason: string): Awaited<ReturnType<Done>> => ({
      ok: false,
      error: { step: 'readCollect', cause: 'invalid-collect', message: `${COLLECT} is not a collect summary: ${reason}` },
    });

    expect(await refusedWith('Mailbox: 40 converted')).toEqual(invalid('no ok field'));
    expect(await refusedWith(JSON.stringify({ startedAt: STARTED }))).toEqual(invalid('no ok field'));
    expect(await refusedWith(JSON.stringify({ ok: 'true', startedAt: STARTED }))).toEqual(invalid('no ok field'));
    expect(await refusedWith(JSON.stringify({ ok: true }))).toEqual(invalid('no startedAt time'));
    expect(await refusedWith(JSON.stringify({ ok: true, startedAt: 'this morning' }))).toEqual(invalid('no startedAt time'));
    expect(await refusedWith(undefined)).toEqual({ ok: false, error: { step: 'readCollect', cause: 'not-found', message: `no such path: ${COLLECT}` } });
  });

  it('when the store has no message index or the state file cannot be read, done stops and the cursor stays', async () => {
    const noIndex = await run({ texts: { [COLLECT]: collectOf(true), [STATE]: stateOf(CURSOR) } });

    expect(noIndex.result).toEqual({ ok: false, error: { step: 'copySnapshot', cause: 'not-found', message: `no such path: ${INDEX}` } });
    expect(noIndex.written).toEqual({});

    const unreadable = await run({ texts: { [COLLECT]: collectOf(true), [STATE]: stateOf(CURSOR), [INDEX]: INDEX_TEXT }, failReadAt: [STATE] });

    expect(unreadable.result).toEqual({ ok: false, error: { step: 'readState', cause: 'invalid-state', message: `cannot read the cursor in ${STATE}: cannot read ${STATE}` } });
    expect(unreadable.written).toEqual({});
  });
});
