import type { Result } from '../domain/result.ts';
import { ok } from '../domain/result.ts';
import type { Clock } from './ports/clock.ts';
import type { Logger } from './ports/logger.ts';
import type { Processes } from './ports/processes.ts';
import type { StepError } from './ports/step-error.ts';

const MS_IN_SECOND = 1000;
// A first full sync reads all the history of each source: it can take hours.
const FIRST_SYNC_LIMIT_MS = 14_400_000;
// 0: done. 3: done, and some items failed (decant tries them again in the next update).
const DONE: ReadonlySet<number> = new Set([0, 3]);

// How far back the store reaches, for all its sources (the chats too). decant keeps it for every later update:
// a first day (`--since <day|all>`), or a count of days before the day of each run (`--since-days <n>`).
export type StoreWindow = { readonly since: string } | { readonly sinceDays: number };

export type StoreSetupSummary = StoreWindow & {
  readonly ok: boolean;
  readonly startedAt: string;
  readonly seconds: number;
  readonly sources: ReadonlyArray<string>;
  // The last line of decant, or the reason that it did not start or end.
  readonly lastLine: string;
};

export type StoreSetupDeps = { readonly processes: Processes; readonly clock: Clock; readonly logger: Logger; readonly store: string; readonly workspace: string };

// `sources` are decant source flags, checked by the command line: `--mailbox`, `--team <name>`, `--sites all`, `--chats all`.
export type StoreSetup = (window: StoreWindow, sources: ReadonlyArray<string>) => Promise<Result<StoreSetupSummary, StepError>>;

const windowFlags = (window: StoreWindow): ReadonlyArray<string> => ('since' in window ? ['--since', window.since] : ['--since-days', String(window.sinceDays)]);

export const createStoreSetup =
  (deps: StoreSetupDeps): StoreSetup =>
  async (window, sources) => {
    const started = deps.clock.now();
    const command = ['decant', '--out', deps.store, ...windowFlags(window), '--yes', ...sources];
    const run = await deps.processes.run(command, { cwd: deps.workspace, timeoutMs: FIRST_SYNC_LIMIT_MS });
    const seconds = Math.round((deps.clock.now().getTime() - started.getTime()) / MS_IN_SECOND);
    const done = run.ok && DONE.has(run.value.exitCode);
    const lastLine = run.ok ? (run.value.output.trim().split('\n').at(-1) ?? '') : run.error.message;
    deps.logger.info('store.setup', { ok: done, sources: sources.length });
    return ok({ ok: done, startedAt: started.toISOString(), seconds, ...window, sources, lastLine });
  };
