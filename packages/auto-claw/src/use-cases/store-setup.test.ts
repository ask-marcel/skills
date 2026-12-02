import { describe, expect, it } from 'bun:test';
import { ok } from '../domain/result.ts';
import { createClockFake } from '../test-helpers/clock-fake.ts';
import { createLoggerFake } from '../test-helpers/logger-fake.ts';
import { createProcessesFake } from '../test-helpers/processes-fake.ts';
import { createStoreSetup } from './store-setup.ts';

const START = '2026-11-30T08:00:00.000Z';
const STORE = 'work/.auto-claw/store';
const WORKSPACE = 'work';
const SOURCES = ['--mailbox', '--calendar', '--team', 'Operations', '--sites', 'all'];
const COMMAND = ['decant', '--out', STORE, '--since', '2026-11-01', '--yes', ...SOURCES];

describe('setting up the decant store at the first start', () => {
  it('store-setup starts the first decant sync of the sources and from the day that the owner chose, and reports its end', async () => {
    const processes = createProcessesFake({
      [COMMAND.join(' ')]: ok({ exitCode: 3, output: 'Mailbox: 120 converted, 2 failed.\nCalendar: 40 converted.\nThe run left 2 items behind.\n' }),
    });
    const logger = createLoggerFake();

    const setup = await createStoreSetup({ processes, clock: createClockFake(START, 600), logger, store: STORE, workspace: WORKSPACE })({ since: '2026-11-01' }, SOURCES);

    expect(setup).toEqual({ ok: true, value: { ok: true, startedAt: START, seconds: 600, since: '2026-11-01', sources: SOURCES, lastLine: 'The run left 2 items behind.' } });
    expect(processes.started).toEqual([{ command: COMMAND, cwd: WORKSPACE, timeoutMs: 14_400_000 }]);
    expect(logger.calls).toEqual([{ level: 'info', event: 'store.setup', meta: { ok: true, sources: 6 } }]);

    const stopped = createProcessesFake({ [COMMAND.join(' ')]: ok({ exitCode: 1, output: 'failed at sync: the sign-in is no longer valid, sign in again\n' }) });
    const failed = await createStoreSetup({ processes: stopped, clock: createClockFake(START, 0), logger: createLoggerFake(), store: STORE, workspace: WORKSPACE })(
      { since: '2026-11-01' },
      SOURCES
    );

    expect(failed.ok && failed.value.ok).toBe(false);
    expect(failed.ok && failed.value.lastLine).toBe('failed at sync: the sign-in is no longer valid, sign in again');
  });

  it('with a window of n days, store-setup gives decant --since-days and reports the count, not a day', async () => {
    const sources = ['--mailbox', '--chats', 'all'];
    const command = ['decant', '--out', STORE, '--since-days', '14', '--yes', ...sources];
    const processes = createProcessesFake({ [command.join(' ')]: ok({ exitCode: 0, output: 'Chats: 12 converted.\n' }) });

    const setup = await createStoreSetup({ processes, clock: createClockFake(START, 60), logger: createLoggerFake(), store: STORE, workspace: WORKSPACE })(
      { sinceDays: 14 },
      sources
    );

    expect(setup).toEqual({ ok: true, value: { ok: true, startedAt: START, seconds: 60, sinceDays: 14, sources, lastLine: 'Chats: 12 converted.' } });
    expect(processes.started).toEqual([{ command, cwd: WORKSPACE, timeoutMs: 14_400_000 }]);
  });
});
