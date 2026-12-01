/*
 * Build-time patches of the bundled tools. The tool repositories do not change: each patch replaces one
 * text in the bundle that `bun build --compile` makes, and the build stops when that text is not found
 * exactly once, because then the tool changed and the patch needs a new review.
 *
 *   playwright   auth and decant load Playwright with `import("playwright")`. An exe cannot hold
 *                Playwright, so the exe loads it from bin/node_modules, next to the exe. The same
 *                patch as the build script of the ask-marcel skill.
 *   locator      read and write find the token helper (ask-marcel-office-auth) on the PATH. The patch
 *                puts the folder of the running exe before the PATH, so that read and write find the
 *                auth exe of the package with no PATH.
 *   child        decant converts each file in a child process that it starts as
 *                `<runtime> <folder>/convert-child.ts`. An exe has no such file, so the child is the
 *                same exe with the flag --decant-convert-child (see decant-entry.ts).
 */
import type { BunPlugin } from 'bun';

export type Patch = { readonly name: string; readonly file: RegExp; readonly from: string; readonly to: string };

const FROM_EXE = 'require("node:path").join(require("node:path").dirname(process.execPath),"node_modules","playwright","index.mjs")';

export const PLAYWRIGHT_SOURCE: Patch = { name: 'playwright', file: /playwright-loader\.ts$/, from: "import('playwright')", to: `import(${FROM_EXE})` };
export const PLAYWRIGHT_BUNDLE: Patch = { name: 'playwright', file: /ask-marcel-office-cli[\\/]dist[\\/]index\.js$/, from: 'import("playwright")', to: `import(${FROM_EXE})` };
export const LOCATOR: Patch = {
  name: 'locator',
  file: /token-helper-locator\.ts$/,
  from: "const folders = (deps.env['PATH'] ?? '').split(';')",
  to: "const folders = [win32.dirname(deps.execPath), ...(deps.env['PATH'] ?? '').split(';')]",
};
export const CHILD: Patch = {
  name: 'child',
  file: /convert-in-child\.ts$/,
  from: 'options.spawn([process.execPath, CHILD_SCRIPT],',
  to: "options.spawn([process.execPath, '--decant-convert-child'],",
};

// The loader of a file: TypeScript for the sources, JavaScript for a built package.
const loaderOf = (path: string): 'ts' | 'js' => (path.endsWith('.ts') ? 'ts' : 'js');

// A Bun plugin that applies the patches and records each one it applied.
export const patchPlugin = (patches: ReadonlyArray<Patch>, applied: Set<string>): BunPlugin => ({
  name: 'auto-claw-package-patches',
  setup: (build) => {
    for (const patch of patches) {
      build.onLoad({ filter: patch.file }, async (args) => {
        const text = await Bun.file(args.path).text();
        if (text.split(patch.from).length !== 2) throw new Error(`patch ${patch.name}: the text is not in ${args.path} exactly once; review the patch`);
        applied.add(patch.name);
        return { loader: loaderOf(args.path), contents: text.split(patch.from).join(patch.to) };
      });
    }
  },
});
