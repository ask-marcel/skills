import { afterAll, describe, expect, it } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { commandOf, createBunTools, ownFolderOf, packagedPathOf, toolVersionsOf } from './tools-bun.ts';

const root = mkdtempSync(path.join(tmpdir(), 'auto-chef-tools-'));
const bin = path.join(root, 'bin');
mkdirSync(bin);
writeFileSync(path.join(bin, 'decant.exe'), '');
writeFileSync(path.join(bin, 'ask-marcel-office-read.exe'), '');
writeFileSync(path.join(bin, 'only-in-the-package-of-auto-chef.exe'), '');
const VERSIONS = { decant: { version: '0.1.1', commit: '22f6ee9' }, 'ask-marcel-office-read': { version: '1.0.0', commit: '30e518b' } };
writeFileSync(path.join(root, 'VERSION.json'), JSON.stringify({ name: 'ask-marcel-auto-chef', version: '0.1.0', tools: VERSIONS }));

afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

describe('finding the programs a run starts', () => {
  it('a tool in the folder of auto-chef.exe comes before the PATH, a tool on the PATH is found there, and a name that is no program is not found', async () => {
    const tools = createBunTools({ ownFolder: bin, inside: [], versions: toolVersionsOf(JSON.stringify({ tools: VERSIONS })) });

    expect(await tools.find('decant')).toEqual({
      ok: true,
      value: { tool: 'decant', path: path.join(bin, 'decant.exe'), place: 'package', version: '0.1.1 (22f6ee9)', command: [path.join(bin, 'decant.exe')] },
    });
    expect(await tools.find('bun')).toEqual({
      ok: true,
      value: { tool: 'bun', path: String(Bun.which('bun')), place: 'path', version: 'unknown', command: [String(Bun.which('bun'))] },
    });
    expect(await tools.find('no-such-program-of-auto-chef')).toEqual({ ok: true, value: undefined });
    expect(await tools.find('only-in-the-package-of-auto-chef')).toEqual({
      ok: true,
      value: {
        tool: 'only-in-the-package-of-auto-chef',
        path: path.join(bin, 'only-in-the-package-of-auto-chef.exe'),
        place: 'package',
        version: 'unknown',
        command: [path.join(bin, 'only-in-the-package-of-auto-chef.exe')],
      },
    });
    expect(await createBunTools({ ownFolder: undefined, inside: [], versions: {} }).find('only-in-the-package-of-auto-chef')).toEqual({ ok: true, value: undefined });
  });

  it('a tool inside auto-chef.exe comes before a file of the same name in its folder and before the PATH, and starts as auto-chef.exe tool <name>', async () => {
    const tools = createBunTools({ ownFolder: bin, inside: ['decant', 'ask-marcel-office-write'], versions: toolVersionsOf(JSON.stringify({ tools: VERSIONS })) });
    const exe = path.join(bin, 'auto-chef.exe');

    expect(await tools.find('decant')).toEqual({ ok: true, value: { tool: 'decant', path: exe, place: 'package', version: '0.1.1 (22f6ee9)', command: [exe, 'tool', 'decant'] } });
    expect(await tools.find('ask-marcel-office-write')).toEqual({
      ok: true,
      value: { tool: 'ask-marcel-office-write', path: exe, place: 'package', version: 'unknown', command: [exe, 'tool', 'ask-marcel-office-write'] },
    });
    expect(await tools.find('ask-marcel-office-read')).toEqual({
      ok: true,
      value: {
        tool: 'ask-marcel-office-read',
        path: path.join(bin, 'ask-marcel-office-read.exe'),
        place: 'package',
        version: '1.0.0 (30e518b)',
        command: [path.join(bin, 'ask-marcel-office-read.exe')],
      },
    });
    expect(commandOf({ ownFolder: bin, inside: ['decant'] }, 'decant')).toEqual([exe, 'tool', 'decant']);
    expect(commandOf({ ownFolder: bin, inside: ['decant'] }, 'ask-marcel-office-read')).toEqual([path.join(bin, 'ask-marcel-office-read.exe')]);
    expect(commandOf({ ownFolder: undefined, inside: [] }, 'decant')).toEqual(['decant']);
  });

  it('the package folder is the folder of auto-chef.exe; under bun there is none, and a tool with no version in VERSION.json gives unknown', () => {
    expect(ownFolderOf(path.join(bin, 'auto-chef.exe'))).toBe(bin);
    expect(ownFolderOf(path.join(bin, 'AUTO-CHEF.EXE'))).toBe(bin);
    expect(ownFolderOf(process.execPath)).toBeUndefined();
    expect(packagedPathOf(bin, 'ask-marcel-office-read')).toBe(path.join(bin, 'ask-marcel-office-read.exe'));
    expect(packagedPathOf(bin, 'ask-marcel-office-write')).toBeUndefined();
    expect(packagedPathOf(undefined, 'decant')).toBeUndefined();
    expect(toolVersionsOf('not json')).toEqual({});
    expect(toolVersionsOf(JSON.stringify({ tools: { decant: { commit: 'abc' }, other: 'x' } }))).toEqual({ decant: 'unknown (abc)' });
  });
});
