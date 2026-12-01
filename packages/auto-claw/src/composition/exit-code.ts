// What a script that starts a command reads back, the same numbers as decant.
export const EXIT_DONE = 0;
export const EXIT_STOPPED = 1;
export const EXIT_BAD_OPTIONS = 2;
// `collect`: a plugin failed. `check`: the workspace is not ready.
export const EXIT_DONE_WITH_FAILURES = 3;

export type CollectOutcome = { readonly ok: boolean; readonly sources: ReadonlyArray<{ readonly status: 'done' | 'failed' }> };

// A store that was not updated stops the run. A failed plugin does not: the plan names it as a source that was not read.
export const exitCodeOfCollect = (outcome: CollectOutcome): number => {
  if (!outcome.ok) return EXIT_STOPPED;
  return outcome.sources.some((source) => source.status === 'failed') ? EXIT_DONE_WITH_FAILURES : EXIT_DONE;
};
