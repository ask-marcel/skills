import type { Plugin } from '../domain/plugin.ts';
import { parsePlugin } from '../domain/plugin.ts';
import { researchOf } from '../domain/research.ts';
import type { Result } from '../domain/result.ts';
import { err, ok } from '../domain/result.ts';
import type { Files } from './ports/files.ts';
import type { Logger } from './ports/logger.ts';
import type { StepError } from './ports/step-error.ts';

export type InvalidPlugin = { readonly file: string; readonly reason: string };

// A research tool for the researcher agent: its plugin and the text of its Research section.
export type ResearchTool = { readonly name: string; readonly kind: Plugin['kind']; readonly research: string };

export type PluginList = {
  readonly enabled: ReadonlyArray<Plugin>;
  readonly disabled: ReadonlyArray<string>;
  readonly invalid: ReadonlyArray<InvalidPlugin>;
  readonly research: ReadonlyArray<ResearchTool>;
};

export type ListPluginsDeps = {
  readonly files: Files;
  readonly logger: Logger;
  readonly pluginsFolder: string;
};

export type ListPlugins = () => Promise<Result<PluginList, StepError>>;

type Loaded = { readonly file: string; readonly plugin: Result<Plugin, { readonly message: string }> };

const loadOne = async (deps: ListPluginsDeps, file: string): Promise<Loaded> => {
  const text = await deps.files.readText(`${deps.pluginsFolder}/${file}`);
  return { file, plugin: text.ok ? parsePlugin(text.value) : text };
};

const pluginsOf = (loaded: ReadonlyArray<Loaded>, enabled: boolean): ReadonlyArray<Plugin> =>
  loaded.flatMap(({ plugin }) => (plugin.ok && plugin.value.enabled === enabled ? [plugin.value] : []));

const researchToolsOf = (plugins: ReadonlyArray<Plugin>): ReadonlyArray<ResearchTool> =>
  plugins.flatMap(({ name, kind, rules }) => {
    const research = researchOf(rules);
    return research === undefined ? [] : { name, kind, research };
  });

const sortOut = (loaded: ReadonlyArray<Loaded>): PluginList => ({
  enabled: pluginsOf(loaded, true),
  disabled: pluginsOf(loaded, false).map((plugin) => plugin.name),
  invalid: loaded.flatMap(({ file, plugin }) => (plugin.ok ? [] : { file, reason: plugin.error.message })),
  research: researchToolsOf(pluginsOf(loaded, true)),
});

export const createListPlugins =
  (deps: ListPluginsDeps): ListPlugins =>
  async () => {
    const names = await deps.files.listFileNames(deps.pluginsFolder);
    // A workspace with no plugins folder has no plugins: the run then reads the store only.
    if (!names.ok && names.error.kind !== 'not-found') return err({ step: 'listPlugins', cause: names.error.kind, message: names.error.message });
    const list = sortOut(await Promise.all((names.ok ? names.value : []).map((file) => loadOne(deps, file))));
    deps.logger.info('plugins.listed', { enabled: list.enabled.length, disabled: list.disabled.length, invalid: list.invalid.length });
    return ok(list);
  };
