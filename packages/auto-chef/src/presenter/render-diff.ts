import { toJsonDocument } from './json-document.ts';

// What the `diff` command prints. `snapshot` is null when no earlier run kept a snapshot.
export type DiffView = { readonly snapshot: string | null; readonly facts: number; readonly factsFile: string };

export const renderDiff = (summary: DiffView): string => toJsonDocument(summary);
