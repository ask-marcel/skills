import { existsSync } from 'node:fs';
import path from 'node:path';
import { ok } from '../domain/result.ts';
import { jsonFieldsOf } from '../domain/utilities/json-fields.ts';
import type { Tools } from '../use-cases/ports/tools.ts';

const OWN_PROGRAM = 'auto-claw.exe';

// The folder of the package: the folder of auto-claw.exe. Under `bun run src/main.ts` the program is bun,
// whose folder can hold the global bins of bun: that folder is not a package.
export const ownFolderOf = (execPath: string): string | undefined => (path.basename(execPath).toLowerCase() === OWN_PROGRAM ? path.dirname(execPath) : undefined);

// The program of a tool in the folder of the package, or undefined.
export const packagedPathOf = (ownFolder: string | undefined, tool: string): string | undefined => {
  if (ownFolder === undefined) return undefined;
  const program = path.join(ownFolder, `${tool}.exe`);
  return existsSync(program) ? program : undefined;
};

// The version of each tool in VERSION.json, as `<version> (<commit>)`. A text that is not JSON gives none.
export const toolVersionsOf = (text: string): Readonly<Record<string, string>> => {
  const tools = jsonFieldsOf(JSON.stringify(jsonFieldsOf(text).tools ?? {}));
  return Object.fromEntries(
    Object.entries(tools).flatMap(([tool, entry]) => {
      if (typeof entry !== 'object' || entry === null) return [];
      const { version, commit } = entry as Record<string, unknown>;
      return [[tool, `${typeof version === 'string' ? version : 'unknown'} (${String(commit)})`]];
    })
  );
};

export type BunToolsOptions = { readonly ownFolder: string | undefined; readonly versions: Readonly<Record<string, string>> };

// The folder of auto-claw.exe first, then the PATH. `Bun.which` reads the PATH the way the shell does,
// and answers null for a program that is not there without a throw, so no error comes from here.
export const createBunTools = (options: BunToolsOptions): Tools => ({
  find: async (tool) => {
    const packaged = packagedPathOf(options.ownFolder, tool);
    if (packaged !== undefined) return ok({ tool, path: packaged, place: 'package', version: options.versions[tool] ?? 'unknown' });
    const onPath = Bun.which(tool);
    return ok(onPath === null ? undefined : { tool, path: onPath, place: 'path', version: 'unknown' });
  },
});
