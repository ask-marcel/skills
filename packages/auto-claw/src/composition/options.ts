import type { Result } from '../domain/result.ts';
import { dayBefore } from '../domain/calendar-day.ts';
import { err, ok } from '../domain/result.ts';
import { sourceFlagsOf } from './source-flags.ts';

export type Options =
  | { readonly command: 'version' }
  | { readonly command: 'paths' }
  | { readonly command: 'plugins'; readonly pluginsFolder: string }
  | { readonly command: 'check'; readonly pluginsFolder: string; readonly memoryFolder: string; readonly store: string }
  | { readonly command: 'collect'; readonly pluginsFolder: string; readonly workspace: string; readonly store: string }
  | { readonly command: 'changes'; readonly home: string; readonly store: string; readonly collectFile: string; readonly pluginsFolder: string; readonly workspace: string }
  | { readonly command: 'done'; readonly home: string; readonly store: string; readonly collectFile: string }
  | { readonly command: 'tidy'; readonly pluginsFolder: string; readonly home: string; readonly deleteArchives: boolean }
  | { readonly command: 'snapshot'; readonly home: string; readonly collectFile: string; readonly inputFile: string }
  | { readonly command: 'diff'; readonly home: string; readonly store: string; readonly collectFile: string }
  | { readonly command: 'store-setup'; readonly workspace: string; readonly store: string; readonly since: string; readonly sources: ReadonlyArray<string> };
export type OptionsError = { readonly message: string };

export const USAGE = [
  'Usage: auto-claw --version',
  '       auto-claw paths',
  '       auto-claw plugins [--workspace <folder>]',
  '       auto-claw check [--workspace <folder>] [--store <folder>]',
  '       auto-claw collect [--workspace <folder>] [--store <folder>]',
  '       auto-claw changes --collect <file> [--workspace <folder>] [--store <folder>]',
  '       auto-claw done --collect <file> [--workspace <folder>] [--store <folder>]',
  '       auto-claw tidy [--workspace <folder>] [--delete-archives]',
  '       auto-claw snapshot --collect <file> --input <file> [--workspace <folder>]',
  '       auto-claw diff --collect <file> [--workspace <folder>] [--store <folder>]',
  '       auto-claw store-setup --since <YYYY-MM-DD|all> | --days <n> <decant source flags> [--workspace <folder>] [--store <folder>]',
].join('\n');

type Context = {
  readonly flags: ReadonlyArray<string>;
  readonly now: Date;
  readonly workspace: string;
  readonly home: string;
  readonly pluginsFolder: string;
  readonly store: string;
  readonly collectFile: string;
};

const refuse = (reason: string): Result<never, OptionsError> => err({ message: `${reason}\n\n${USAGE}` });

const flagOf = (flags: ReadonlyArray<string>, name: string, fallback: string): string => {
  const at = flags.indexOf(name);
  return at === -1 ? fallback : (flags[at + 1] ?? fallback);
};

// A step of a run reads the JSON that `collect` printed, so it cannot run without that file.
const withCollect = (command: string, context: Context, options: Options): Result<Options, OptionsError> =>
  context.collectFile === '' ? refuse(`${command} needs --collect <file>, the JSON that collect printed`) : ok(options);

const snapshotOptions = (context: Context): Result<Options, OptionsError> => {
  const inputFile = flagOf(context.flags, '--input', '');
  if (inputFile === '') return refuse('snapshot needs --input <file>, the JSON of what the run proposed');
  return withCollect('snapshot', context, { command: 'snapshot', home: context.home, collectFile: context.collectFile, inputFile });
};

// The first decant sync: from which day, and which sources. The skill asks the owner both at the first start.
// `--days <n>`: the day n days before today, so that the first sync is short (decant takes a day, not a count).
const sinceOf = (context: Context): string => {
  const days = flagOf(context.flags, '--days', '');
  if (days === '') return flagOf(context.flags, '--since', '');
  const count = Number(days);
  return Number.isSafeInteger(count) && count > 0 ? dayBefore(context.now, count) : '';
};

const storeSetupOptions = (context: Context): Result<Options, OptionsError> => {
  const since = sinceOf(context);
  if (since === '') return refuse('store-setup needs --since <YYYY-MM-DD|all> or --days <n>, the first day of the store');
  const sources = sourceFlagsOf(context.flags);
  return sources.ok ? ok({ command: 'store-setup', workspace: context.workspace, store: context.store, since, sources: sources.value }) : refuse(sources.error);
};

const BUILDERS: Readonly<Record<string, (context: Context) => Result<Options, OptionsError>>> = {
  '--version': () => ok({ command: 'version' }),
  // The absolute path of each tool of the package, for the agents that start them.
  paths: () => ok({ command: 'paths' }),
  plugins: (context) => ok({ command: 'plugins', pluginsFolder: context.pluginsFolder }),
  check: (context) => ok({ command: 'check', pluginsFolder: context.pluginsFolder, memoryFolder: `${context.home}/memory`, store: context.store }),
  // The archive months older than 12 months go only with this flag: the owner's yes.
  tidy: (context) => ok({ command: 'tidy', pluginsFolder: context.pluginsFolder, home: context.home, deleteArchives: context.flags.includes('--delete-archives') }),
  collect: (context) => ok({ command: 'collect', pluginsFolder: context.pluginsFolder, workspace: context.workspace, store: context.store }),
  changes: (context) =>
    withCollect('changes', context, {
      command: 'changes',
      home: context.home,
      store: context.store,
      collectFile: context.collectFile,
      pluginsFolder: context.pluginsFolder,
      workspace: context.workspace,
    }),
  done: (context) => withCollect('done', context, { command: 'done', home: context.home, store: context.store, collectFile: context.collectFile }),
  diff: (context) => withCollect('diff', context, { command: 'diff', home: context.home, store: context.store, collectFile: context.collectFile }),
  snapshot: snapshotOptions,
  'store-setup': storeSetupOptions,
};

export const parseOptions = (argv: ReadonlyArray<string>, cwd: string, now: Date = new Date()): Result<Options, OptionsError> => {
  if (argv.length === 0) return refuse('no command');
  const [command = '', ...flags] = argv;
  if (!Object.hasOwn(BUILDERS, command)) return refuse(`unknown command: ${command}`);
  // The workspace is the folder that holds `.auto-claw/`. With no flag it is the folder the command runs in.
  const workspace = flagOf(flags, '--workspace', cwd);
  const home = `${workspace}/.auto-claw`;
  const context = { flags, now, workspace, home, pluginsFolder: `${home}/plugins`, store: flagOf(flags, '--store', `${home}/store`), collectFile: flagOf(flags, '--collect', '') };
  return BUILDERS[command]?.(context) ?? refuse(`unknown command: ${command}`);
};
