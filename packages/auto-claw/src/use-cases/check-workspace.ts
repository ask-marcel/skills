import type { OverLimit } from '../domain/memory-limits.ts';
import type { StaleFollowUp } from '../domain/stale-follow-ups.ts';
import type { Result } from '../domain/result.ts';
import { ok } from '../domain/result.ts';
import type { InvalidPlugin, PluginList } from './list-plugins.ts';
import { overLimitIn, staleIn } from './memory-sizes.ts';
import type { Clock } from './ports/clock.ts';
import type { Files } from './ports/files.ts';
import type { Logger } from './ports/logger.ts';
import type { StepError } from './ports/step-error.ts';
import type { FoundTool, Tools } from './ports/tools.ts';
import { findTools, PACKAGE_TOOLS } from './find-tools.ts';
import { isStoreSetUp } from './store-set-up.ts';

// The memory files the owner must give before the first run.
export const REQUIRED_MEMORY: ReadonlyArray<string> = ['folder-rules.md'];

// A program that a research tool calls and that is not on the PATH.
export type MissingResearchTool = { readonly plugin: string; readonly command: string };

export type Readiness = {
  readonly ready: boolean;
  // False when the workspace has no memory folder: a new workspace. The skill then starts its first-run questions.
  readonly setUp: boolean;
  // False when the decant store has no source yet: the skill runs store-setup before the first collect.
  readonly storeSetUp: boolean;
  readonly missingTools: ReadonlyArray<string>;
  // Each tool of the package that a run can start: its path, its place (package or PATH) and its version.
  readonly tools: ReadonlyArray<FoundTool>;
  readonly missingMemory: ReadonlyArray<string>;
  readonly invalidPlugins: ReadonlyArray<InvalidPlugin>;
  // A file over its size limit. It does not change `ready`: phase 1 runs, and the clean-up is the first question of phase 2.
  readonly overLimit: ReadonlyArray<OverLimit>;
  // An open follow-up older than 60 days: the owner closes it or keeps it.
  readonly staleFollowUps: ReadonlyArray<StaleFollowUp>;
  // A research tool does not stop the daily run, so this list does not change `ready`.
  readonly missingResearchTools: ReadonlyArray<MissingResearchTool>;
};

export type CheckWorkspaceDeps = {
  readonly files: Files;
  readonly tools: Tools;
  readonly logger: Logger;
  readonly memoryFolder: string;
  readonly storeFolder: string;
  readonly pluginsFolder: string;
  readonly clock: Clock;
};

export type CheckWorkspace = (plugins: PluginList) => Promise<Result<Readiness, StepError>>;

const missingOf = async (names: ReadonlyArray<string>, isThere: (name: string) => Promise<boolean>): Promise<ReadonlyArray<string>> => {
  const checked = await Promise.all(names.map(async (name) => ({ name, there: await isThere(name) })));
  return checked.filter((entry) => !entry.there).map((entry) => entry.name);
};

const hasMemory = async (deps: CheckWorkspaceDeps, file: string): Promise<boolean> => {
  const text = await deps.files.readText(`${deps.memoryFolder}/${file}`);
  return text.ok;
};

const researchProgramsOf = (plugins: PluginList): ReadonlyArray<MissingResearchTool> =>
  plugins.enabled.flatMap((plugin) => (plugin.kind === 'tool' && plugin.command !== undefined ? { plugin: plugin.name, command: plugin.command } : []));

const missingResearchOf = async (deps: CheckWorkspaceDeps, plugins: PluginList): Promise<ReadonlyArray<MissingResearchTool>> => {
  const programs = researchProgramsOf(plugins);
  const { missing } = await findTools(
    deps.tools,
    programs.map((program) => program.command)
  );
  return programs.filter((program) => missing.includes(program.command));
};

export const createCheckWorkspace =
  (deps: CheckWorkspaceDeps): CheckWorkspace =>
  async (plugins) => {
    const { found: tools, missing: missingTools } = await findTools(deps.tools, PACKAGE_TOOLS);
    const missingMemory = await missingOf(REQUIRED_MEMORY, (file) => hasMemory(deps, file));
    const memory = await deps.files.exists(deps.memoryFolder);
    const overLimit = await overLimitIn(deps.files, deps.memoryFolder, deps.pluginsFolder);
    const storeSetUp = await isStoreSetUp(deps.files, deps.storeFolder);
    const ready = storeSetUp && [missingTools, missingMemory, plugins.invalid].every((list) => list.length === 0);
    deps.logger.info('workspace.checked', { ready, missingTools: missingTools.length, missingMemory: missingMemory.length, invalidPlugins: plugins.invalid.length });
    return ok({
      ready,
      setUp: memory.ok && memory.value,
      storeSetUp,
      missingTools,
      tools,
      missingMemory,
      invalidPlugins: plugins.invalid,
      overLimit,
      staleFollowUps: await staleIn(deps.files, deps.memoryFolder, deps.clock.now()),
      missingResearchTools: await missingResearchOf(deps, plugins),
    });
  };
