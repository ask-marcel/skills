import type { Result } from '../domain/result.ts';
import { err, ok } from '../domain/result.ts';
import { formatError } from '../domain/utilities/format-error.ts';
import type { ProcessError, Processes, ProcessOptions, ProcessRun } from '../use-cases/ports/processes.ts';

const MS_IN_SECOND = 1000;
// The end of the output holds the reason of a failure, so the end is what is kept.
const OUTPUT_LIMIT = 4000;

const textOf = async (stream: ReadableStream<Uint8Array>): Promise<string> => new Response(stream).text();

// The time limit is a timer and a kill, not the `timeout` option of Bun.spawn: on Windows that
// option reported a signal for a program that had ended by itself (probe of 17 Nov 2026, Bun 1.4.4).
// A program that this timer stopped has a signal code. A program that ended by itself has none.
const runProcess = async (resolve: Resolve, command: ReadonlyArray<string>, options: ProcessOptions): Promise<Result<ProcessRun, ProcessError>> => {
  try {
    const [program = '', ...rest] = command;
    const child = Bun.spawn([...resolve(program), ...rest], { cwd: options.cwd, stdout: 'pipe', stderr: 'pipe' });
    const timer = setTimeout(() => child.kill(), options.timeoutMs);
    const [stdout, stderr, exitCode] = await Promise.all([textOf(child.stdout), textOf(child.stderr), child.exited]);
    clearTimeout(timer);
    if (child.signalCode !== null) return err({ kind: 'timed-out', message: `stopped after ${options.timeoutMs / MS_IN_SECOND} seconds` });
    return ok({ exitCode, output: `${stdout}${stderr}`.slice(-OUTPUT_LIMIT) });
  } catch (error) {
    return err({ kind: 'not-started', message: formatError(error) });
  }
};

// The program name of a command, mapped to the command that starts it: the tool of the package (a program,
// or auto-claw.exe tool <name>) before the PATH.
export type Resolve = (program: string) => ReadonlyArray<string>;

export const createBunProcesses = (resolve: Resolve = (program) => [program]): Processes => ({ run: async (command, options) => runProcess(resolve, command, options) });
