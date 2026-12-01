import { describe, expect, it } from 'bun:test';
import type { Plugin } from '../domain/plugin.ts';
import { pluginNameUnsafe } from '../domain/plugin.ts';
import { err, ok } from '../domain/result.ts';
import { createClockFake } from '../test-helpers/clock-fake.ts';
import { createFilesFake } from '../test-helpers/files-fake.ts';
import type { FilesFake } from '../test-helpers/files-fake.ts';
import { createLoggerFake } from '../test-helpers/logger-fake.ts';
import { createProcessesFake } from '../test-helpers/processes-fake.ts';
import { createCollect } from './collect.ts';

const STORE = 'work/.auto-claw/store';
const WORKSPACE = 'work';
const START = '2026-11-17T08:00:00.000Z';
const DECANT = `decant update --out ${STORE}`;
const DECANT_LIMIT = 1_800_000;
const PLUGIN_LIMIT = 900_000;

const script = (name: string, run: string): Plugin => ({ name: pluginNameUnsafe(name), kind: 'script', enabled: true, rules: '', run });
const tickets = script('tickets', 'bun tools/tickets.ts --since 2d');
const dashboards = script('dashboards', 'bun tools/dashboards.ts');
const commits = script('commits', 'bun tools/commits.ts');
const transcripts: Plugin = { name: pluginNameUnsafe('transcripts'), kind: 'agent', enabled: true, rules: '## Read\n- Read all new transcripts.' };

const cloudLogs: Plugin = { name: pluginNameUnsafe('cloud-logs'), kind: 'tool', enabled: true, command: 'cloudcli', rules: '## Research\n- Tools: `cloudcli logs`.' };

// A store with one source: the store is set up.
// Its one source has a `_` inside its name, beside the own files of decant.
const storeReady = (): FilesFake =>
  createFilesFake({
    entries: {
      [STORE]: [
        { name: '.decant.json', isFolder: false, modifiedAt: START },
        { name: '_archive', isFolder: true, modifiedAt: START },
        { name: 'Sites_2026', isFolder: true, modifiedAt: START },
      ],
    },
  });

const done = (source: string): { source: string; status: 'done'; seconds: number } => ({ source, status: 'done', seconds: 30 });

describe('collecting the sources of a run', () => {
  it('a collect starts decant update and each enabled script plugin, and records each source as done with its duration', async () => {
    const processes = createProcessesFake();
    const logger = createLoggerFake();
    const collect = createCollect({ files: storeReady(), processes, clock: createClockFake(START, 30), logger, store: STORE, workspace: WORKSPACE });

    const summary = await collect([tickets, dashboards]);

    expect(summary).toEqual({ ok: true, value: { ok: true, startedAt: START, sources: [done('decant'), done('tickets'), done('dashboards')], agentPlugins: [] } });
    expect(processes.started).toEqual([
      { command: ['decant', 'update', '--out', STORE], cwd: WORKSPACE, timeoutMs: DECANT_LIMIT },
      { command: ['bun', 'tools/tickets.ts', '--since', '2d'], cwd: WORKSPACE, timeoutMs: PLUGIN_LIMIT },
      { command: ['bun', 'tools/dashboards.ts'], cwd: WORKSPACE, timeoutMs: PLUGIN_LIMIT },
    ]);
    expect(logger.calls).toEqual([{ level: 'info', event: 'collect.done', meta: { ok: true, done: 3, failed: 0 } }]);

    const itemsLeft = createProcessesFake({ [DECANT]: ok({ exitCode: 3, output: 'Mailbox: 40 converted, 2 failed.' }) });
    const again = await createCollect({
      files: storeReady(),
      processes: itemsLeft,
      clock: createClockFake(START, 30),
      logger: createLoggerFake(),
      store: STORE,
      workspace: WORKSPACE,
    })([]);

    expect(again).toEqual({ ok: true, value: { ok: true, startedAt: START, sources: [done('decant')], agentPlugins: [] } });
  });

  it('a sign-in error from decant marks the collect as failed, so that the cursor will not move', async () => {
    const output = 'Mailbox: started\nCalendar: not read\nfailed at sync: the sign-in is no longer valid, sign in again\n';
    const processes = createProcessesFake({ [DECANT]: ok({ exitCode: 1, output }) });
    const logger = createLoggerFake();

    const summary = await createCollect({ files: storeReady(), processes, clock: createClockFake(START, 30), logger, store: STORE, workspace: WORKSPACE })([tickets]);

    expect(summary).toEqual({
      ok: true,
      value: {
        ok: false,
        startedAt: START,
        sources: [{ source: 'decant', status: 'failed', seconds: 30, reason: 'exit code 1: failed at sync: the sign-in is no longer valid, sign in again' }, done('tickets')],
        agentPlugins: [],
      },
    });
    expect(logger.calls).toEqual([{ level: 'info', event: 'collect.done', meta: { ok: false, done: 1, failed: 1 } }]);
  });

  it('a script plugin that fails or passes its time limit is recorded as failed, and the other sources still run', async () => {
    const processes = createProcessesFake({
      'bun tools/tickets.ts --since 2d': ok({ exitCode: 2, output: 'cannot reach the database' }),
      'bun tools/dashboards.ts': err({ kind: 'timed-out', message: 'stopped after 900 seconds' }),
    });

    const summary = await createCollect({ files: storeReady(), processes, clock: createClockFake(START, 30), logger: createLoggerFake(), store: STORE, workspace: WORKSPACE })([
      tickets,
      dashboards,
      commits,
    ]);

    expect(summary).toEqual({
      ok: true,
      value: {
        ok: true,
        startedAt: START,
        sources: [
          done('decant'),
          { source: 'tickets', status: 'failed', seconds: 30, reason: 'exit code 2: cannot reach the database' },
          { source: 'dashboards', status: 'failed', seconds: 30, reason: 'stopped after 900 seconds' },
          done('commits'),
        ],
        agentPlugins: [],
      },
    });
  });

  it('an agent plugin is not started by collect, and it is listed for the agent of the skill', async () => {
    const processes = createProcessesFake();

    const summary = await createCollect({ files: storeReady(), processes, clock: createClockFake(START, 30), logger: createLoggerFake(), store: STORE, workspace: WORKSPACE })([
      transcripts,
      tickets,
    ]);

    expect(summary).toEqual({ ok: true, value: { ok: true, startedAt: START, sources: [done('decant'), done('tickets')], agentPlugins: ['transcripts'] } });
    expect(processes.started.map((process) => process.command[0])).toEqual(['decant', 'bun']);
  });

  it('a tool plugin is used for research only: collect does not start it, and it is not listed as an agent plugin', async () => {
    const processes = createProcessesFake();

    const summary = await createCollect({ files: storeReady(), processes, clock: createClockFake(START, 30), logger: createLoggerFake(), store: STORE, workspace: WORKSPACE })([
      cloudLogs,
      tickets,
    ]);

    expect(summary).toEqual({ ok: true, value: { ok: true, startedAt: START, sources: [done('decant'), done('tickets')], agentPlugins: [] } });
    expect(processes.started.map((process) => process.command[0])).toEqual(['decant', 'bun']);
  });

  it('a script plugin with timeout_minutes gets that time limit instead of 15 minutes', async () => {
    const processes = createProcessesFake();
    const commitsSlow: Plugin = {
      name: pluginNameUnsafe('code-commits'),
      kind: 'script',
      enabled: true,
      rules: '',
      run: 'bun --cwd C:/collectors sync-all.ts',
      timeoutMinutes: 60,
    };

    await createCollect({ files: storeReady(), processes, clock: createClockFake(START, 30), logger: createLoggerFake(), store: STORE, workspace: WORKSPACE })([
      commitsSlow,
      tickets,
    ]);

    expect(processes.started.map((process) => process.timeoutMs)).toEqual([DECANT_LIMIT, 3_600_000, PLUGIN_LIMIT]);
  });

  it('a collect on a store with no source is failed, the store is not set up, so that the cursor cannot move, and the plugins still run', async () => {
    const processes = createProcessesFake();
    const files = createFilesFake({
      entries: {
        [STORE]: [
          { name: '.decant.json', isFolder: false, modifiedAt: START },
          { name: 'Picked', isFolder: true, modifiedAt: START },
        ],
      },
    });

    const summary = await createCollect({ files, processes, clock: createClockFake(START, 30), logger: createLoggerFake(), store: STORE, workspace: WORKSPACE })([tickets]);

    expect(summary).toEqual({
      ok: true,
      value: {
        ok: false,
        startedAt: START,
        sources: [{ source: 'decant', status: 'failed', seconds: 0, reason: 'the store is not set up: run store-setup first' }, done('tickets')],
        agentPlugins: [],
      },
    });
    expect(processes.started.map((process) => process.command[0])).toEqual(['bun']);
  });
});
