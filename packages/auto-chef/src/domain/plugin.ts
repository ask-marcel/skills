import type { Result } from './result.ts';
import { err, ok } from './result.ts';
import { researchOf } from './research.ts';
import { splitRun } from './run-command.ts';

export type PluginName = string & { readonly __brand: 'PluginName' };
export type PluginKind = 'script' | 'agent' | 'tool';

type PluginBase = {
  readonly name: PluginName;
  readonly enabled: boolean;
  readonly rules: string;
  // `tidy` deletes the data of the plugin (`data/<name>/`) after this number of days. With none, the data stays.
  readonly keepDays?: number;
  // `output` is the folder that a script plugin writes (from the workspace, or a full path): `changes` reads it for news.
  readonly output?: string;
};

// A script plugin is collected by its command line. An agent plugin has rules only: the agent obeys them.
// A tool plugin is for research only: no run collects it. Its command, when it has one, is the program
// that its Research section calls (a CLI); a tool with no command is an MCP connector.
// `timeoutMinutes` replaces the 15-minute limit of `collect` for a slow source (1 to 120 minutes).
export type ScriptPlugin = PluginBase & { readonly kind: 'script'; readonly run: string; readonly timeoutMinutes?: number };
export type AgentPlugin = PluginBase & { readonly kind: 'agent' };
export type ToolPlugin = PluginBase & { readonly kind: 'tool'; readonly command?: string };
export type Plugin = ScriptPlugin | AgentPlugin | ToolPlugin;

// Why a plugin file is refused, in words the owner of the file can act on.
export type PluginError = { readonly message: string };

const NAME = /^[a-z][a-z0-9-]*$/;
const FENCE = '---';
const NO_FRONT_MATTER: PluginError = { message: 'the file must start with a front matter block between two --- lines' };

// The name becomes a folder name for the data of the plugin, so it is checked before it goes anywhere.
export const parsePluginName = (raw: string): Result<PluginName, PluginError> =>
  NAME.test(raw) ? ok(raw as PluginName) : err({ message: `name must be lower-case letters, digits and hyphens, not "${raw}"` });

// Test helper: a name with no check. Production code builds the name through parsePluginName.
export const pluginNameUnsafe = (value: string): PluginName => value as PluginName;

// `key: value   # note`: the note after the value is for the owner of the file, not for the run.
const fieldOf = (line: string): readonly [string, string] => {
  const [key] = line.split(':', 1);
  const [value] = line.slice(key.length + 1).split(' #', 1);
  return [key, value.trim()];
};

type Fields = ReadonlyMap<string, string>;
type Build = (fields: Fields, base: PluginBase) => Result<Plugin, PluginError>;

const MAX_TIMEOUT_MINUTES = 120;

const timeoutOf = (raw: string | undefined): Result<number | undefined, PluginError> => {
  if (raw === undefined) return ok(undefined);
  const minutes = Number(raw);
  const valid = Number.isSafeInteger(minutes) && minutes >= 1 && minutes <= MAX_TIMEOUT_MINUTES;
  return valid ? ok(minutes) : err({ message: `timeout_minutes must be a whole number from 1 to ${MAX_TIMEOUT_MINUTES}, not "${raw}"` });
};

const buildScript: Build = (fields, base) => {
  const run = fields.get('run') ?? '';
  if (run === '') return err({ message: 'a script plugin needs a run line with its command' });
  const command = splitRun(run);
  if (!command.ok) return command;
  const timeout = timeoutOf(fields.get('timeout_minutes'));
  return timeout.ok ? ok({ ...base, kind: 'script', run, timeoutMinutes: timeout.value, output: fields.get('output') }) : timeout;
};

const buildTool: Build = (fields, base) =>
  researchOf(base.rules) === undefined
    ? err({ message: 'a tool plugin needs a ## Research section with its commands' })
    : ok({ ...base, kind: 'tool', command: fields.get('command') });

const BUILDS: Readonly<Record<PluginKind, Build>> = { script: buildScript, agent: (_fields, base) => ok({ ...base, kind: 'agent' }), tool: buildTool };

// A value that is not a whole number of 1 or more is left out: a bad line must never delete data.
const keepDaysOf = (raw: string | undefined): number | undefined => {
  const days = Number(raw);
  return Number.isSafeInteger(days) && days >= 1 ? days : undefined;
};

const fromFields = (fields: Fields, rules: string): Result<Plugin, PluginError> => {
  const name = parsePluginName(fields.get('name') ?? '');
  if (!name.ok) return name;
  const kind = fields.get('kind') ?? '';
  if (!Object.hasOwn(BUILDS, kind)) return err({ message: `kind must be script, agent or tool, not "${kind}"` });
  return BUILDS[kind as PluginKind](fields, { name: name.value, enabled: fields.get('enabled') !== 'false', rules, keepDays: keepDaysOf(fields.get('keep_days')) });
};

export const parsePlugin = (text: string): Result<Plugin, PluginError> => {
  const lines = text.split(/\r?\n/);
  const end = lines.indexOf(FENCE, 1);
  if (end === -1 || lines[0] !== FENCE) return err(NO_FRONT_MATTER);
  const fields = new Map(lines.slice(1, end).map((line) => fieldOf(line)));
  const rules = lines.slice(end + 1).join('\n');
  return fromFields(fields, rules.trim());
};
