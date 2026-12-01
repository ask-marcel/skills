import { afterAll, describe, expect, it } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createBunTools, ownFolderOf, packagedPathOf, toolVersionsOf } from './tools-bun.ts';

const root = mkdtempSync(path.join(tmpdir(), 'auto-claw-tools-'));
const bin = path.join(root, 'bin');
mkdirSync(bin);
writeFileSync(path.join(bin, 'decant.exe'), '');
writeFileSync(path.join(bin, 'ask-marcel-office-read.exe'), '');
writeFileSync(path.join(bin, 'only-in-the-package-of-auto-claw.exe'), '');
const VERSIONS = { decant: { version: '0.1.1', commit: '22f6ee9' }, 'ask-marcel-office-read': { version: '1.0.0', commit: '30e518b' } };
writeFileSync(path.join(root, 'VERSION.json'), JSON.stringify({ name: 'ask-marcel-auto-claw', version: '0.1.0', tools: VERSIONS }));

afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

describe('finding the programs a run starts', () => {
  it('a tool in the folder of auto-claw.exe comes before the PATH, a tool on the PATH is found there, and a name that is no program is not found', async () => {
    const tools = createBunTools({ ownFolder: bin, versions: toolVersionsOf(JSON.stringify({ tools: VERSIONS })) });

    expect(await tools.find('decant')).toEqual({ ok: true, value: { tool: 'decant', path: path.join(bin, 'decant.exe'), place: 'package', version: '0.1.1 (22f6ee9)' } });
    expect(await tools.find('bun')).toEqual({ ok: true, value: { tool: 'bun', path: String(Bun.which('bun')), place: 'path', version: 'unknown' } });
    expect(await tools.find('no-such-program-of-auto-claw')).toEqual({ ok: true, value: undefined });
    expect(await tools.find('only-in-the-package-of-auto-claw')).toEqual({
      ok: true,
      value: { tool: 'only-in-the-package-of-auto-claw', path: path.join(bin, 'only-in-the-package-of-auto-claw.exe'), place: 'package', version: 'unknown' },
    });
    expect(await createBunTools({ ownFolder: undefined, versions: {} }).find('only-in-the-package-of-auto-claw')).toEqual({ ok: true, value: undefined });
  });

  it('the package folder is the folder of auto-claw.exe; under bun there is none, and a tool with no version in VERSION.json gives unknown', () => {
    expect(ownFolderOf(path.join(bin, 'auto-claw.exe'))).toBe(bin);
    expect(ownFolderOf(path.join(bin, 'AUTO-CLAW.EXE'))).toBe(bin);
    expect(ownFolderOf(process.execPath)).toBeUndefined();
    expect(packagedPathOf(bin, 'ask-marcel-office-read')).toBe(path.join(bin, 'ask-marcel-office-read.exe'));
    expect(packagedPathOf(bin, 'ask-marcel-office-write')).toBeUndefined();
    expect(packagedPathOf(undefined, 'decant')).toBeUndefined();
    expect(toolVersionsOf('not json')).toEqual({});
    expect(toolVersionsOf(JSON.stringify({ tools: { decant: { commit: 'abc' }, other: 'x' } }))).toEqual({ decant: 'unknown (abc)' });
  });
});
