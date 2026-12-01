import { afterAll, describe, expect, it } from 'bun:test';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

// The download script of the skill folder, run by Windows PowerShell with a local source: no network.
const SCRIPT = path.join(import.meta.dir, '..', '..', '..', 'skills', 'ask-marcel-auto-claw', 'get-tools.ps1');
const TOOLS = ['auto-claw', 'decant', 'ask-marcel-office-auth', 'ask-marcel-office-read', 'ask-marcel-office-write'];
const VERSION = '9.8.7';
const ZIP = `ask-marcel-auto-claw-${VERSION}-win-x64.zip`;
const TEST_LIMIT = 120_000;
const root = mkdtempSync(path.join(tmpdir(), 'auto-claw-get-tools-'));

afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

// A skill folder of the version, as `npx skills` gives it: the text and the script, no bin folder.
const skillFolder = (name: string): string => {
  const folder = path.join(root, name, 'ask-marcel-auto-claw');
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, 'SKILL.md'), `---\nname: ask-marcel-auto-claw\ndescription: A test.\nmetadata:\n  version: "${VERSION}"\n---\n`);
  cpSync(SCRIPT, path.join(folder, 'get-tools.ps1'));
  return folder;
};

// A release folder with the zip and its .sha256 file. `sum` replaces the true checksum.
const release = (name: string, info: Record<string, unknown>, sum?: string): string => {
  const stage = path.join(root, name, 'stage');
  const bin = path.join(stage, 'ask-marcel-auto-claw', 'bin');
  mkdirSync(bin, { recursive: true });
  for (const tool of TOOLS) writeFileSync(path.join(bin, `${tool}.exe`), `not a real ${tool}`);
  writeFileSync(path.join(stage, 'ask-marcel-auto-claw', 'VERSION.json'), JSON.stringify(info));
  const source = path.join(root, name, 'release');
  mkdirSync(source);
  const tar = path.join(process.env['SystemRoot'] ?? String.raw`C:\Windows`, 'System32', 'tar.exe');
  Bun.spawnSync([tar, '-a', '-c', '-f', path.join(source, ZIP), '-C', stage, 'ask-marcel-auto-claw']);
  const hash = new Bun.CryptoHasher('sha256').update(readFileSync(path.join(source, ZIP))).digest('hex');
  writeFileSync(path.join(source, `${ZIP}.sha256`), `${sum ?? hash}  ${ZIP}\n`);
  return source;
};

const getTools = (folder: string, args: ReadonlyArray<string>): { readonly exitCode: number; readonly output: string } => {
  const run = Bun.spawnSync(['powershell', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(folder, 'get-tools.ps1'), ...args], { stdout: 'pipe', stderr: 'pipe' });
  return { exitCode: run.exitCode, output: `${run.stdout.toString()}${run.stderr.toString()}` };
};

// Windows PowerShell and the Windows tar exist only on Windows: the Linux runner of CI skips these tests.
describe.skipIf(process.platform !== 'win32')('getting the exes for a skill folder with no bin folder', () => {
  it(
    'a zip whose checksum matches gives bin and VERSION.json in the destination, outside the skill folder',
    () => {
      const folder = skillFolder('good');
      const destination = path.join(root, 'good', 'tools', VERSION);

      const ran = getTools(folder, ['-Source', release('good', { version: VERSION }), '-Destination', destination]);

      expect(ran.exitCode).toBe(0);
      expect(ran.output).toContain('SHA-256 ok');
      expect(ran.output).toContain('warning: the exes of this release are not signed.');
      expect(readdirSync(path.join(destination, 'bin')).toSorted((a, b) => a.localeCompare(b))).toEqual(TOOLS.map((tool) => `${tool}.exe`).toSorted((a, b) => a.localeCompare(b)));
      expect(existsSync(path.join(destination, 'VERSION.json'))).toBe(true);
      expect(existsSync(path.join(folder, 'bin'))).toBe(false);
    },
    TEST_LIMIT
  );

  it(
    'a zip whose checksum does not match, a zip of another version, or unsigned exes in a signed release write nothing',
    () => {
      const cases = [
        { name: 'bad-sum', source: () => release('bad-sum', { version: VERSION }, '0'.repeat(64)), says: 'the .sha256 file says' },
        { name: 'other-version', source: () => release('other-version', { version: '1.0.0' }), says: 'the zip holds version 1.0.0' },
        { name: 'unsigned', source: () => release('unsigned', { version: VERSION, signer: { subject: 'CN=Test', thumbprint: 'AB' } }), says: 'not a valid signature of CN=Test' },
      ];
      for (const { name, source, says } of cases) {
        const destination = path.join(root, name, 'tools');

        const ran = getTools(skillFolder(name), ['-Source', source(), '-Destination', destination]);

        expect(ran.exitCode).not.toBe(0);
        expect(ran.output).toContain(says);
        expect(existsSync(destination)).toBe(false);
      }
    },
    TEST_LIMIT
  );

  it(
    'a dry run prints the version, the source and the destination, and gets and writes nothing',
    () => {
      const destination = path.join(root, 'dry', 'tools');

      const ran = getTools(skillFolder('dry'), ['-DryRun', '-Destination', destination]);

      expect(ran.exitCode).toBe(0);
      expect(ran.output).toContain(`get-tools: version ${VERSION}`);
      expect(ran.output).toContain(`https://github.com/ask-marcel/skills/releases/download/auto-claw-v${VERSION}/${ZIP}`);
      expect(ran.output).toContain('dry run, nothing is downloaded and nothing is written');
      expect(existsSync(destination)).toBe(false);
    },
    TEST_LIMIT
  );
});
