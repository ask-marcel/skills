import type { Patch } from './patches.ts';
import { patchPlugin } from './patches.ts';

export type Exe = { readonly entry: string; readonly outfile: string; readonly patches: ReadonlyArray<Patch> };

// One Windows x64 exe with the Bun runtime inside, so that the machine needs no Bun. Playwright stays
// outside the exe (bin/node_modules). Every patch must apply, or the build stops.
export const compileExe = async (exe: Exe): Promise<void> => {
  const applied = new Set<string>();
  const built = await Bun.build({
    entrypoints: [exe.entry],
    compile: { target: 'bun-windows-x64', outfile: exe.outfile },
    external: ['playwright', 'playwright-core'],
    plugins: [patchPlugin(exe.patches, applied)],
    minify: true,
  });
  if (!built.success) throw new Error(`cannot build ${exe.outfile}: ${built.logs.map(String).join('\n')}`);
  const missing = exe.patches.filter((patch) => !applied.has(patch.name));
  if (missing.length > 0) throw new Error(`${exe.outfile}: the patch ${missing.map((patch) => patch.name).join(', ')} did not apply; review the patches`);
};
