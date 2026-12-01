import type { Result } from '../../domain/result.ts';

export type ToolsError = { readonly kind: 'lookup-failed'; readonly tool: string; readonly message: string };

// Where a run finds a program: `package` is the folder of auto-claw.exe (the zip of the skill), `path` is the PATH.
export type ToolPlace = 'package' | 'path';

// A program that a run can start, at its absolute path. The version of a tool of the package comes from
// VERSION.json; a tool that only the PATH has gives `unknown`.
export type FoundTool = { readonly tool: string; readonly path: string; readonly place: ToolPlace; readonly version: string };

// The command-line programs a run starts: where is each one on this machine? Undefined: in no place.
export type Tools = {
  readonly find: (tool: string) => Promise<Result<FoundTool | undefined, ToolsError>>;
};
