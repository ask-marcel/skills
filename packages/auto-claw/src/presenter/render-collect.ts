import { toJsonDocument } from './json-document.ts';

// What the `collect` command prints. The presenter does not see the use-cases, so it names the
// shape it renders; the collect summary of the use-case fits it.
export type CollectView = {
  readonly ok: boolean;
  readonly startedAt: string;
  readonly endedAt: string;
  readonly storeBusy: boolean;
  readonly sources: ReadonlyArray<{ readonly source: string; readonly status: 'done' | 'failed' | 'busy'; readonly seconds: number; readonly reason?: string }>;
  readonly agentPlugins: ReadonlyArray<string>;
};

export const renderCollect = (summary: CollectView): string => toJsonDocument(summary);
