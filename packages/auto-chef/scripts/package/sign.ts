/*
 * Authenticode signing of the exes of the package. The certificate is in the Windows certificate store of the
 * current user only while the owner is connected in SimplySign Desktop (Certum's cloud certificate). The build
 * gets only the thumbprint and the time-stamp server from the environment: never a key, a token or a file, and
 * never a thumbprint in the code or the docs (a new issue of the certificate changes it).
 *
 *   AUTO_CHEF_SIGN_THUMBPRINT   the SHA-1 thumbprint of the code-signing certificate (Cert:\CurrentUser\My)
 *   AUTO_CHEF_TIMESTAMP_URL     the RFC 3161 time-stamp server (the README names the one that Certum documents)
 *   SIGNTOOL                    the path of signtool.exe, when it is not on the PATH or in the Windows SDK
 *
 * With signtool: `signtool sign /sha1 <thumbprint> /tr <url> /td sha256 /fd sha256 /v <file>`, then
 * `signtool verify /pa /all <file>`. Without signtool, the same certificate signs through PowerShell
 * `Set-AuthenticodeSignature`. After the signature, each exe must give the status Valid with that thumbprint,
 * and it must start. The certificate has a monthly limit of signatures: tests and local builds do not sign.
 */
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

export type Signer = { readonly thumbprint: string; readonly timestampUrl: string };
export type SignedBy = {
  readonly subject: string;
  readonly thumbprint: string;
  readonly timestampUrl: string;
  readonly tool: string;
  readonly signedAt: Readonly<Record<string, string>>;
};

export const signerFromEnv = (): Signer | undefined => {
  const thumbprint = (process.env['AUTO_CHEF_SIGN_THUMBPRINT'] ?? '').replaceAll(' ', '').toUpperCase();
  if (thumbprint === '') return undefined;
  const timestampUrl = process.env['AUTO_CHEF_TIMESTAMP_URL'] ?? '';
  if (timestampUrl === '') throw new Error('AUTO_CHEF_SIGN_THUMBPRINT is set, but AUTO_CHEF_TIMESTAMP_URL is not: name the RFC 3161 time-stamp server.');
  return { thumbprint, timestampUrl };
};

// The newest signtool.exe of the Windows SDK, or the one that SIGNTOOL or the PATH names.
const signtoolPath = (): string | undefined => {
  const named = process.env['SIGNTOOL'] ?? Bun.which('signtool');
  if (named !== undefined && named !== null) return named;
  const kits = path.join(process.env['ProgramFiles(x86)'] ?? String.raw`C:\Program Files (x86)`, 'Windows Kits', '10', 'bin');
  if (!existsSync(kits)) return undefined;
  const versions = readdirSync(kits)
    .filter((name) => /^\d+\./.test(name))
    .toSorted((a, b) => b.localeCompare(a, 'en', { numeric: true }));
  return versions.map((version) => path.join(kits, version, 'x64', 'signtool.exe')).find((candidate) => existsSync(candidate));
};

const powershell = (script: string): string => {
  const run = Bun.spawnSync(['powershell', '-NoProfile', '-NonInteractive', '-Command', script], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(`powershell failed: ${run.stderr.toString().trim()}`);
  return run.stdout.toString().trim();
};

// A single-quoted PowerShell string: a quote inside is doubled.
const quoted = (text: string): string => `'${text.replaceAll("'", "''")}'`;

const storePathOf = (signer: Signer): string => path.win32.join(String.raw`Cert:\CurrentUser\My`, signer.thumbprint);

// The certificate is in the store only while the owner is connected in SimplySign Desktop.
const checkCertificate = (signer: Signer): void => {
  if (powershell(`Test-Path -LiteralPath ${quoted(storePathOf(signer))}`) !== 'True') {
    throw new Error('the code-signing certificate is not in the Windows store of the current user: connect SimplySign Desktop, then run the build again.');
  }
};

const signOne = (file: string, signer: Signer, signtool: string | undefined): void => {
  if (signtool === undefined) {
    const certificate = `(Get-Item ${quoted(storePathOf(signer))})`;
    const status = powershell(
      `(Set-AuthenticodeSignature -LiteralPath ${quoted(file)} -Certificate ${certificate} -HashAlgorithm SHA256 -TimestampServer ${quoted(signer.timestampUrl)}).Status`
    );
    if (status !== 'Valid') throw new Error(`cannot sign ${file}: Set-AuthenticodeSignature gave ${status}`);
    return;
  }
  const run = Bun.spawnSync([signtool, 'sign', '/sha1', signer.thumbprint, '/tr', signer.timestampUrl, '/td', 'sha256', '/fd', 'sha256', '/v', file], {
    stdout: 'pipe',
    stderr: 'pipe',
  });
  if (run.exitCode !== 0) throw new Error(`cannot sign ${file}: ${run.stdout.toString()}${run.stderr.toString()}`);
  const verify = Bun.spawnSync([signtool, 'verify', '/pa', '/all', file], { stdout: 'pipe', stderr: 'pipe' });
  if (verify.exitCode !== 0) throw new Error(`signtool verify refuses ${file}: ${verify.stdout.toString()}${verify.stderr.toString()}`);
};

// The subject of the signature of a file, after a check that it is Valid and made with the thumbprint.
const verifiedSubject = (file: string, signer: Signer): string => {
  const answer = powershell(`$s = Get-AuthenticodeSignature -LiteralPath ${quoted(file)}; "$($s.Status)|$($s.SignerCertificate.Thumbprint)|$($s.SignerCertificate.Subject)"`);
  const [status, thumbprint, subject = ''] = answer.split('|', 3);
  if (status !== 'Valid' || thumbprint !== signer.thumbprint) throw new Error(`${file}: the signature is ${status} with ${thumbprint}, not Valid with ${signer.thumbprint}`);
  return subject;
};

// Signs each exe, checks its signature, and starts it, so that a signature that breaks an exe stops the build.
// `starts` gives the arguments that make each exe print and end.
export const signExes = (files: ReadonlyArray<{ readonly file: string; readonly starts: ReadonlyArray<string> }>, signer: Signer): SignedBy => {
  checkCertificate(signer);
  const signtool = signtoolPath();
  let subject = '';
  const signedAt: Record<string, string> = {};
  for (const { file, starts } of files) {
    signOne(file, signer, signtool);
    subject = verifiedSubject(file, signer);
    signedAt[path.basename(file)] = new Date().toISOString();
    const run = Bun.spawnSync([file, ...starts], { stdout: 'pipe', stderr: 'pipe', stdin: 'ignore' });
    if (run.exitCode !== 0) throw new Error(`${file} does not start after its signature (exit ${run.exitCode})`);
    console.log(`signed: ${path.basename(file)}`);
  }
  return { subject, thumbprint: signer.thumbprint, timestampUrl: signer.timestampUrl, tool: signtool === undefined ? 'Set-AuthenticodeSignature' : 'signtool', signedAt };
};
