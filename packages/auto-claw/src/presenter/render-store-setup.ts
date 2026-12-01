import { toJsonDocument } from './json-document.ts';

// What the `store-setup` command prints.
export type StoreSetupView = {
  readonly ok: boolean;
  readonly startedAt: string;
  readonly seconds: number;
  readonly since: string;
  readonly sources: ReadonlyArray<string>;
  readonly lastLine: string;
};

export const renderStoreSetup = (summary: StoreSetupView): string => toJsonDocument(summary);
