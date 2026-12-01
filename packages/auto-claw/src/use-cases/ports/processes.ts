import type { Result } from '../../domain/result.ts';

// A program that ended, whatever its exit code: the caller decides which codes are a success.
export type ProcessRun = { readonly exitCode: number; readonly output: string };

export type ProcessError = { readonly kind: 'not-started' | 'timed-out'; readonly message: string };

export type ProcessOptions = { readonly cwd: string; readonly timeoutMs: number };

// Starts a program with its arguments as a list, never through a shell, and stops it at the time limit.
export type Processes = {
  readonly run: (command: ReadonlyArray<string>, options: ProcessOptions) => Promise<Result<ProcessRun, ProcessError>>;
};
