import { createHash } from 'node:crypto';
import type { Result } from './result.ts';
import { err, ok } from './result.ts';
import { isTime } from './run-state.ts';
import { jsonFieldsOf } from './utilities/json-fields.ts';

// The receipt of a run: one entry for each rule and agent plugin, that says what the run did with it. `done` checks
// the entries against the plugin files now, so that a run cannot close in silence on a plugin that it forgot, or on
// a plugin file that changed after the run read it.

// The first 12 characters of the SHA-256 of a plugin file: the run gives it back, and `done` compares.
export const hashOf = (text: string): string => createHash('sha256').update(text).digest('hex').slice(0, 12);

// A rule or agent plugin of the folder now, as the receipt sees it.
export type AccountedPlugin = { readonly name: string; readonly hash: string; readonly always: boolean };

export const RESULTS = ['applied', 'not-due', 'failed'] as const;
export type ReceiptEntry = { readonly name: string; readonly hash: string; readonly result: string; readonly proof: string | null; readonly why: string | null };

// `plugins`: each rule and agent plugin at the close, with its hash, for the compare of the next run.
export type Receipt = {
  readonly at: string;
  readonly noReceipt: string | null;
  readonly plugins: ReadonlyArray<{ readonly name: string; readonly hash: string }>;
  readonly entries: ReadonlyArray<ReceiptEntry>;
};

export type ReceiptError = { readonly message: string };

type Fields = Readonly<Record<string, unknown>>;

const fieldsOf = (value: unknown): Fields | undefined => (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Fields) : undefined);
const textOrNull = (value: unknown): string | null => (typeof value === 'string' && value.trim() !== '' ? value : null);

const entryOf = (value: unknown): ReceiptEntry | undefined => {
  const fields = fieldsOf(value);
  if (fields === undefined) return undefined;
  const { name, hash, result } = fields;
  if (typeof name !== 'string' || typeof hash !== 'string' || typeof result !== 'string') return undefined;
  return { name, hash, result, proof: textOrNull(fields['proof']), why: textOrNull(fields['why']) };
};

const INPUT_FORM = 'the receipt input must be { "plugins": [{ "name", "hash", "result", "proof" or "why" }] }';

export const parseReceiptInput = (text: string): Result<ReadonlyArray<ReceiptEntry>, ReceiptError> => {
  const { plugins } = jsonFieldsOf(text);
  if (!Array.isArray(plugins)) return err({ message: INPUT_FORM });
  const entries = plugins.map((one: unknown) => entryOf(one));
  return entries.every((entry) => entry !== undefined) ? ok(entries) : err({ message: INPUT_FORM });
};

const isResult = (result: string): boolean => (RESULTS as ReadonlyArray<string>).includes(result);

const entryProblem = (entry: ReceiptEntry): string | undefined => {
  if (!isResult(entry.result)) return `${entry.name}: result must be applied, not-due or failed, not "${entry.result}"`;
  if (entry.result === 'applied') return entry.proof === null ? `${entry.name}: applied needs proof` : undefined;
  return entry.why === null ? `${entry.name}: ${entry.result} needs why` : undefined;
};

const problemOf = (entries: ReadonlyArray<ReceiptEntry>, plugins: ReadonlyArray<AccountedPlugin>, nothingNew: boolean): string | undefined => {
  const named = new Set(entries.map((entry) => entry.name));
  const missing = plugins.filter((plugin) => (!nothingNew || plugin.always) && !named.has(plugin.name)).map((plugin) => plugin.name);
  if (missing.length > 0) return `no receipt for: ${missing.join(', ')}`;
  const hashes = new Map(plugins.map((plugin) => [plugin.name, plugin.hash]));
  const unknown = entries.find((entry) => !hashes.has(entry.name));
  if (unknown !== undefined) return `no rule or agent plugin named: ${unknown.name}`;
  const changed = entries.filter((entry) => hashes.get(entry.name) !== entry.hash).map((entry) => entry.name);
  if (changed.length > 0) return `changed during the run: ${changed.join(', ')}: read it again (\`plugins\`), then write the receipt again`;
  return entries.map((entry) => entryProblem(entry)).find((problem) => problem !== undefined);
};

// Each rule and agent plugin needs an entry, or only the `always` plugins when nothing is new. With no receipt
// input, the entries are empty: a folder with a rule or agent plugin then refuses the close.
export const checkReceipt = (entries: ReadonlyArray<ReceiptEntry>, plugins: ReadonlyArray<AccountedPlugin>, nothingNew: boolean): Result<undefined, ReceiptError> => {
  const problem = problemOf(entries, plugins, nothingNew);
  return problem === undefined ? ok(undefined) : err({ message: problem });
};

export const receiptOf = (at: string, plugins: ReadonlyArray<AccountedPlugin>, entries: ReadonlyArray<ReceiptEntry>, noReceipt: string | null): Receipt => ({
  at,
  noReceipt,
  plugins: plugins.map((plugin) => ({ name: plugin.name, hash: plugin.hash })),
  entries,
});

export const receiptText = (receipt: Receipt): string => `${JSON.stringify(receipt, undefined, 2)}\n`;

const pluginOf = (value: unknown): { readonly name: string; readonly hash: string } | undefined => {
  const fields = fieldsOf(value) ?? {};
  return typeof fields['name'] === 'string' && typeof fields['hash'] === 'string' ? { name: fields['name'], hash: fields['hash'] } : undefined;
};

// A list that every item of a file gave, with no item that could not be read.
const isComplete = <T>(list: ReadonlyArray<T | undefined>): list is ReadonlyArray<T> => !list.includes(undefined);

// The receipt of the last close, or undefined when there is none or it cannot be read.
export const parseReceipt = (text: string): Receipt | undefined => {
  const fields = jsonFieldsOf(text);
  const { at, plugins, entries } = fields;
  if (!isTime(at) || !Array.isArray(plugins) || !Array.isArray(entries)) return undefined;
  const known = plugins.map((one: unknown) => pluginOf(one));
  const read = entries.map((one: unknown) => entryOf(one));
  if (!isComplete(known) || !isComplete(read)) return undefined;
  return { at, noReceipt: textOrNull(fields['noReceipt']), plugins: known, entries: read };
};

export type PluginChange = { readonly name: string; readonly change: 'new' | 'changed' | 'removed' };

// The rule and agent plugins that are new, changed or removed since the last close. With no last receipt, none: the
// first run after the update is a baseline.
export const pluginsChangedOf = (last: Receipt | undefined, now: ReadonlyArray<AccountedPlugin>): ReadonlyArray<PluginChange> => {
  if (last === undefined) return [];
  const known = new Set(last.plugins.map((plugin) => plugin.name));
  const same = new Set(last.plugins.map((plugin) => `${plugin.name} ${plugin.hash}`));
  const names = new Set(now.map((plugin) => plugin.name));
  const changes: ReadonlyArray<PluginChange> = [
    ...now.flatMap((plugin): ReadonlyArray<PluginChange> => {
      if (!known.has(plugin.name)) return [{ name: plugin.name, change: 'new' }];
      return same.has(`${plugin.name} ${plugin.hash}`) ? [] : [{ name: plugin.name, change: 'changed' }];
    }),
    ...last.plugins.filter((plugin) => !names.has(plugin.name)).map((plugin): PluginChange => ({ name: plugin.name, change: 'removed' })),
  ];
  return changes.toSorted((a, b) => a.name.localeCompare(b.name));
};
