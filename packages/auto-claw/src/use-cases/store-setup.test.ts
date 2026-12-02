import { describe, expect, it } from 'bun:test';
import type { IndexedMessage } from '../domain/message-index.ts';
import { err, ok } from '../domain/result.ts';
import { createClockFake } from '../test-helpers/clock-fake.ts';
import { createFilesFake } from '../test-helpers/files-fake.ts';
import type { FilesFake, FilesFakeSeed } from '../test-helpers/files-fake.ts';
import { createLoggerFake } from '../test-helpers/logger-fake.ts';
import type { LoggerFake } from '../test-helpers/logger-fake.ts';
import { createProcessesFake } from '../test-helpers/processes-fake.ts';
import type { ProcessesFake } from '../test-helpers/processes-fake.ts';
import { createStoreFake } from '../test-helpers/store-fake.ts';
import type { StoreSetup } from './store-setup.ts';
import { createStoreSetup } from './store-setup.ts';

const START = '2026-11-30T08:00:00.000Z';
const STORE = 'work/.auto-claw/store';
const WORKSPACE = 'work';
const MARKER = 'work/.auto-claw/store-sync.json';
const SELF = ['C:/pkg/bin/auto-claw.exe'];
const OWN_PID = 100;
const SOURCES = ['--mailbox', '--calendar', '--team', 'Operations', '--sites', 'all'];
const COMMAND = ['decant', '--out', STORE, '--since', '2026-11-01', '--yes', ...SOURCES];
const LIMIT = 14_400_000;

const record = (files: { readonly written: Readonly<Record<string, string>> }): unknown => JSON.parse(files.written[MARKER] ?? 'null');

const setupOf = (
  processes: ProcessesFake,
  seed: FilesFakeSeed = {},
  messages: ReadonlyArray<IndexedMessage> = [],
  step = 600
): { readonly setup: StoreSetup; readonly files: FilesFake; readonly logger: LoggerFake } => {
  const files = createFilesFake(seed);
  const logger = createLoggerFake();
  const reader = createStoreFake({ indexes: { [`${STORE}/Mailbox/_meta/messages.jsonl`]: messages } });
  const setup = createStoreSetup({
    processes,
    files,
    reader,
    clock: createClockFake(START, step),
    logger,
    store: STORE,
    workspace: WORKSPACE,
    marker: MARKER,
    pid: OWN_PID,
    self: SELF,
  });
  return { setup, files, logger };
};

describe('setting up the decant store at the first start', () => {
  it('store-setup starts the first decant sync of the sources and from the day that the owner chose, and reports its end', async () => {
    const processes = createProcessesFake({
      [COMMAND.join(' ')]: ok({ exitCode: 3, output: 'Mailbox: 120 converted, 2 failed.\nCalendar: 40 converted.\nThe run left 2 items behind.\n' }),
    });
    const { setup, files, logger } = setupOf(processes);

    const summary = await setup.wait({ since: '2026-11-01' }, SOURCES);

    expect(summary).toEqual({ ok: true, value: { ok: true, startedAt: START, seconds: 600, since: '2026-11-01', sources: SOURCES, lastLine: 'The run left 2 items behind.' } });
    expect(processes.started).toEqual([{ command: COMMAND, cwd: WORKSPACE, timeoutMs: LIMIT }]);
    expect(logger.calls).toEqual([{ level: 'info', event: 'store.setup', meta: { ok: true, sources: 6 } }]);
    // The record names this process while decant runs, and the end of the sync after it.
    expect(record(files)).toEqual({
      pid: OWN_PID,
      startedAt: START,
      window: { since: '2026-11-01' },
      sources: SOURCES,
      background: false,
      earlier: null,
      end: { endedAt: '2026-11-30T08:10:00.000Z', ok: true, exitCode: 3, lastLine: 'The run left 2 items behind.' },
    });

    const stopped = createProcessesFake({ [COMMAND.join(' ')]: ok({ exitCode: 1, output: 'failed at sync: the sign-in is no longer valid, sign in again\n' }) });
    const failed = await setupOf(stopped).setup.wait({ since: '2026-11-01' }, SOURCES);

    expect(failed.ok && failed.value.ok).toBe(false);
    expect(failed.ok && failed.value.lastLine).toBe('failed at sync: the sign-in is no longer valid, sign in again');
  });

  it('with a window of n days, store-setup gives decant --since-days and reports the count, not a day', async () => {
    const sources = ['--mailbox', '--chats', 'all'];
    const command = ['decant', '--out', STORE, '--since-days', '14', '--yes', ...sources];
    const processes = createProcessesFake({ [command.join(' ')]: ok({ exitCode: 0, output: 'Chats: 12 converted.\n' }) });

    const setup = await setupOf(processes, {}, [], 60).setup.wait({ sinceDays: 14 }, sources);

    expect(setup).toEqual({ ok: true, value: { ok: true, startedAt: START, seconds: 60, sinceDays: 14, sources, lastLine: 'Chats: 12 converted.' } });
    expect(processes.started).toEqual([{ command, cwd: WORKSPACE, timeoutMs: LIMIT }]);
  });

  it('when the end cannot be written, store-setup still reports the sync and logs it: the record then reads as a sync with no result', async () => {
    const processes = createProcessesFake();
    const { setup, files, logger } = setupOf(processes);
    let writes = 0;
    const failsSecond = {
      ...files,
      writeText: async (path: string, text: string) => {
        writes += 1;
        return writes === 2 ? err({ kind: 'write-failed' as const, path, message: `cannot write ${path}` }) : files.writeText(path, text);
      },
    };
    const kept = createStoreSetup({
      processes,
      files: failsSecond,
      reader: createStoreFake(),
      clock: createClockFake(START, 0),
      logger,
      store: STORE,
      workspace: WORKSPACE,
      marker: MARKER,
      pid: OWN_PID,
      self: SELF,
    });

    const summary = await kept.wait({ since: '2026-11-01' }, ['--mailbox']);

    expect(summary.ok && summary.value.ok).toBe(true);
    expect(record(files)).toMatchObject({ pid: OWN_PID, end: null });
    expect(logger.calls.at(-1)).toEqual({ level: 'warn', event: 'store-sync.unkept', meta: { cause: 'write-failed' } });
    expect(setup).toBeDefined();
  });

  it('a record that cannot be written stops store-setup before decant starts', async () => {
    const processes = createProcessesFake();

    const setup = await setupOf(processes, { failWriteAt: [MARKER] }).setup.wait({ since: '2026-11-01' }, SOURCES);

    expect(setup).toEqual({ ok: false, error: { step: 'writeStoreSync', cause: 'write-failed', message: `cannot write ${MARKER}` } });
    expect(processes.started).toEqual([]);
  });
});
