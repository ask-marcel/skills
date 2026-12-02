import { toJsonDocument } from './json-document.ts';

// What the `store-setup` command prints. The window is a first day (`since`) or a count of days (`sinceDays`).
export type StoreSetupView = ({ readonly since: string } | { readonly sinceDays: number }) & {
  readonly ok: boolean;
  readonly startedAt: string;
  readonly seconds: number;
  readonly sources: ReadonlyArray<string>;
  readonly lastLine: string;
};

export const renderStoreSetup = (summary: StoreSetupView): string => toJsonDocument(summary);
