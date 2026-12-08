import { toJsonDocument } from './json-document.ts';

// What the `plugins` command prints. The presenter does not see the use-cases, so it names the
// shape it renders; the plugin list of the use-case fits it.
export type PluginListView = {
  // Each plugin file of the plugins folder: the folder makes a plugin on. `hash` goes back in the receipt of the run.
  readonly plugins: ReadonlyArray<{
    readonly name: string;
    readonly kind: string;
    readonly rules: string;
    readonly hash: string;
    readonly proof: string | null;
    readonly always?: boolean;
  }>;
  readonly invalid: ReadonlyArray<{ readonly file: string; readonly reason: string }>;
  // The research tools for the researcher agent: each with the text of its Research section.
  readonly research: ReadonlyArray<{ readonly name: string; readonly kind: string; readonly research: string }>;
  // The rule plugins: each with its steps, the text of its Rules section and of its Map section (or null).
  readonly rules: ReadonlyArray<{ readonly name: string; readonly steps: ReadonlyArray<string>; readonly rules: string; readonly map: string | null }>;
  // The rule and agent plugins with no Proof line.
  readonly noProof: ReadonlyArray<string>;
};

// One JSON document, so the agent that started the command reads it with no parsing rule of its own.
export const renderPlugins = (list: PluginListView): string => toJsonDocument(list);
