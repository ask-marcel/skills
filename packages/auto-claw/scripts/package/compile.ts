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

// The entry of decant.exe: the sync, or the conversion child that the patch `child` starts.
export const decantEntryText = (decant: string): string => {
  const child = JSON.stringify(`${decant}/src/infra/convert-child.ts`);
  const main = JSON.stringify(`${decant}/src/main.ts`);
  return [
    "if (process.argv[2] === '--decant-convert-child') {",
    `  const { answerConversion } = await import(${child});`,
    '  await Bun.write(Bun.stdout, await answerConversion(await Bun.stdin.text()));',
    '} else {',
    `  await import(${main});`,
    '}',
    '',
  ].join('\n');
};
