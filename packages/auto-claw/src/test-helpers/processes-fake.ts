import type { Result } from '../domain/result.ts';
import { ok } from '../domain/result.ts';
import type { ProcessError, Processes, ProcessOptions, ProcessRun } from '../use-cases/ports/processes.ts';

export type StartedProcess = ProcessOptions & { readonly command: ReadonlyArray<string> };

export type ProcessesFake = Processes & {
  // Each program the code started, in order, with its folder and its time limit.
  readonly started: ReadonlyArray<StartedProcess>;
};

// The outcome of a command line, keyed by the line with single spaces. A line with no outcome ends with exit code 0.
export const createProcessesFake = (outcomes: Readonly<Record<string, Result<ProcessRun, ProcessError>>> = {}): ProcessesFake => {
  const started: StartedProcess[] = [];
  return {
    started,
    run: async (command, options) => {
      started.push({ command, ...options });
      return outcomes[command.join(' ')] ?? ok({ exitCode: 0, output: '' });
    },
  };
};
