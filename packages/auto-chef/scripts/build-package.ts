#!/usr/bin/env bun
/*
 * Builds the zip of the skill into dist/ (git-ignored), with its checksum file:
 *
 *   ask-marcel-auto-chef-<version>-win-x64.zip          one folder ask-marcel-auto-chef/: the skill text of
 *                                                       skills/ask-marcel-auto-chef/, CHANGELOG.md, VERSION.json,
 *                                                       and bin/ with auto-chef.exe, which also holds decant and the
 *                                                       three office tools (`auto-chef.exe tool <name> ...`)
 *   ask-marcel-auto-chef-<version>-win-x64.zip.sha256   the SHA-256 of the zip
 *
 * The tools come from the local repositories next to the skills repository (or DECANT_REPO and OFFICE_CLI_REPO):
 * decant, and ask-marcel-office-cli (auth, read, write). They are read, never changed.
 *
 * The exe is signed when AUTO_CHEF_SIGN_THUMBPRINT names a code-signing certificate of the Windows store
 * (scripts/package/sign.ts). A build with no certificate stops, unless --unsigned says that it is a local test.
 *
 * The build refuses:
 *   - a tree of this repository with changes that no commit holds (unless --dirty),
 *   - a tool repository with changes to tracked files,
 *   - a personal name (the identity check of the whole repository; IDENTITY_DENYLIST from the environment),
 *   - a SKILL.md whose name is not its folder name, whose description is not 1 to 1,024 characters, or whose
 *     metadata.version is not the version of package.json,
 *   - a file of a workspace (.auto-claw/, memory/, a plan file, the write log) or a plugin file in the zip.
 *
 * Usage (from packages/auto-chef):
 *   bun run scripts/build-package.ts                     # signed: AUTO_CHEF_SIGN_THUMBPRINT is set
 *   bun run scripts/build-package.ts --unsigned          # a local test package, not for a release
 *   bun run scripts/build-package.ts --unsigned --dirty  # a test of uncommitted work: its commit ends with -dirty
 */
import { cpSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { compileExe } from './package/compile.ts';
import type { InsideTool } from './package/one-exe.ts';
import { oneExeEntryText, patchesOf } from './package/one-exe.ts';
import { CHILD, LOCATOR, LOCATOR_BUNDLE, PLAYWRIGHT_SOURCE } from './package/patches.ts';
import type { SignedBy } from './package/sign.ts';
import { signerFromEnv, signExes } from './package/sign.ts';
import { checkSkillText, pluginFilesIn } from './package/skill-text.ts';
import { checkTree, commitOf, workspaceFilesIn, zipFolder } from './package/tree.ts';

const ROOT = process.cwd();
// This folder is packages/auto-chef of the skills repository; the tool repositories are next to that repository.
const REPOSITORY = path.join(ROOT, '..', '..');
const REPOS = path.join(REPOSITORY, '..');
const DECANT = path.resolve(process.env['DECANT_REPO'] ?? path.join(REPOS, 'decant'));
const OFFICE = path.resolve(process.env['OFFICE_CLI_REPO'] ?? path.join(REPOS, 'ask-marcel-office-cli'));
const DIST = path.join(ROOT, 'dist');
// The zip holds one folder whose name is the `name` of SKILL.md, so that an unzip into the skills folder of an
// agent gives <skills>/ask-marcel-auto-chef: a new version replaces the old one in the same place.
const SKILL = 'ask-marcel-auto-chef';
const TEXT = path.join(REPOSITORY, 'skills', SKILL);

const versionOf = async (file: string): Promise<string> => String(((await Bun.file(file).json()) as { version?: unknown }).version);

const version = await versionOf(path.join(ROOT, 'package.json'));
const stageRoot = path.join(DIST, 'stage');
const stage = path.join(stageRoot, SKILL);
const bin = path.join(stage, 'bin');

const dirty = process.argv.includes('--dirty');
const signer = signerFromEnv();
if (signer === undefined && !process.argv.includes('--unsigned')) {
  throw new Error('no AUTO_CHEF_SIGN_THUMBPRINT: a package to give out has signed exes. Add --unsigned for a local test package.');
}
if (!dirty) checkTree(ROOT, 'this repository', 'all');
checkTree(DECANT, 'decant', 'tracked');
checkTree(OFFICE, 'ask-marcel-office-cli', 'tracked');
checkSkillText(TEXT, version);
const identity = Bun.spawnSync(['bash', path.join(ROOT, 'scripts', 'check-identity.sh'), '--all'], { cwd: REPOSITORY, stdout: 'inherit', stderr: 'inherit' });
if (identity.exitCode !== 0) throw new Error('the identity check found a personal name: nothing is built');

rmSync(DIST, { recursive: true, force: true });
mkdirSync(bin, { recursive: true });

// The tools inside auto-chef.exe, one line each. A tool runs as `auto-chef.exe tool <name> ...`.
const INSIDE: ReadonlyArray<InsideTool> = [
  { tool: 'decant', entry: path.join(DECANT, 'src', 'main.ts'), patches: [LOCATOR_BUNDLE, CHILD] },
  { tool: 'ask-marcel-office-auth', entry: path.join(OFFICE, 'auth', 'src', 'main.ts'), patches: [PLAYWRIGHT_SOURCE] },
  { tool: 'ask-marcel-office-read', entry: path.join(OFFICE, 'read', 'src', 'main.ts'), patches: [LOCATOR] },
  { tool: 'ask-marcel-office-write', entry: path.join(OFFICE, 'write', 'src', 'main.ts'), patches: [LOCATOR] },
];
const entry = path.join(DIST, '.build', 'one-exe.ts');
mkdirSync(path.dirname(entry), { recursive: true });
writeFileSync(entry, oneExeEntryText(path.join(ROOT, 'src', 'main.ts'), path.join(DECANT, 'src', 'infra', 'convert-child.ts'), INSIDE));
const exe = path.join(bin, 'auto-chef.exe');
console.log(`build: auto-chef.exe with ${INSIDE.map(({ tool }) => tool).join(', ')}`);
await compileExe({ entry, outfile: exe, patches: patchesOf(INSIDE) });
rmSync(path.join(DIST, '.build'), { recursive: true, force: true });

// The exe prints its version and ends: the proof that a signature did not break it.
const signedBy: SignedBy | undefined = signer === undefined ? undefined : signExes([{ file: exe, starts: ['--version'] }], signer);

// Playwright cannot be inside an exe: auth loads it from bin/node_modules, in the version that auth installs.
for (const module of ['playwright', 'playwright-core']) cpSync(path.join(OFFICE, 'node_modules', module), path.join(bin, 'node_modules', module), { recursive: true });

// The skill text (every file of skills/ask-marcel-auto-chef: the clean tree holds only committed files), then the change log.
cpSync(TEXT, stage, { recursive: true });
cpSync(path.join(ROOT, 'CHANGELOG.md'), path.join(stage, 'CHANGELOG.md'));

const officeVersion = async (tool: string): Promise<{ version: string; commit: string }> => ({
  version: await versionOf(path.join(OFFICE, tool, 'package.json')),
  commit: commitOf(OFFICE),
});
const versionFile = {
  name: SKILL,
  version,
  platform: 'win-x64',
  bun: Bun.version,
  signer: signedBy ?? null,
  exe: 'bin/auto-chef.exe',
  // Each tool runs as `auto-chef.exe tool <name> ...`.
  inside: INSIDE.map(({ tool }) => tool),
  tools: {
    'auto-claw': { version, commit: dirty ? `${commitOf(ROOT)}-dirty` : commitOf(ROOT) },
    decant: { version: await versionOf(path.join(DECANT, 'package.json')), commit: commitOf(DECANT) },
    'ask-marcel-office-auth': await officeVersion('auth'),
    'ask-marcel-office-read': await officeVersion('read'),
    'ask-marcel-office-write': await officeVersion('write'),
    playwright: { version: await versionOf(path.join(OFFICE, 'node_modules', 'playwright', 'package.json')), commit: 'npm' },
  },
};
writeFileSync(path.join(stage, 'VERSION.json'), `${JSON.stringify(versionFile, undefined, 2)}\n`);

const refused = [...workspaceFilesIn(stage), ...pluginFilesIn(stage)];
if (refused.length > 0) throw new Error(`a file of a workspace or a plugin file is in the package: ${refused.join(', ')}`);

const zip = zipFolder(stageRoot, SKILL, path.join(DIST, `${SKILL}-${version}-win-x64.zip`));
// The checksum is a separate file of the release: the zip holds the skill text, so its checksum cannot be inside it.
const sha256 = new Bun.CryptoHasher('sha256').update(readFileSync(zip)).digest('hex');
writeFileSync(`${zip}.sha256`, `${sha256}  ${path.basename(zip)}\n`);
const sizes = Object.fromEntries([zip, exe].map((file) => [path.basename(file), `${(statSync(file).size / 1024 / 1024).toFixed(1)} MB`]));
console.log(JSON.stringify({ version, zip, sha256, signed: signedBy !== undefined, sizes }, undefined, 2));
