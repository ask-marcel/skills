import type { DraftFact, DraftMatch, MoveFact } from '../domain/learn-diff.ts';
import { matchDraft, missingFact, moveFacts, textFact } from '../domain/learn-diff.ts';
import type { IndexedMessage } from '../domain/message-index.ts';
import type { Result } from '../domain/result.ts';
import { err, ok } from '../domain/result.ts';
import { runStamp } from '../domain/run-stamp.ts';
import type { DraftShot } from '../domain/snapshot-input.ts';
import { draftFileName } from '../domain/snapshot-input.ts';
import type { Clock } from './ports/clock.ts';
import type { Files } from './ports/files.ts';
import type { Logger } from './ports/logger.ts';
import type { StepError } from './ports/step-error.ts';
import type { Store } from './ports/store.ts';
import { readIndex } from './find-changes.ts';
import { readCollect } from './read-collect.ts';
import type { LastSnapshot } from './read-snapshot.ts';
import { readLastSnapshot } from './read-snapshot.ts';
import { writeFiles } from './write-files.ts';

export type DiffSummary = { readonly snapshot: string | null; readonly facts: number; readonly factsFile: string };
export type DiffDeps = { readonly files: Files; readonly store: Store; readonly clock: Clock; readonly logger: Logger; readonly home: string; readonly storeFolder: string };

// Takes the JSON that `collect` printed: diff runs after the collect, before any draft of this run is touched.
export type Diff = (collectFile: string) => Promise<Result<DiffSummary, StepError>>;

type Judged = { readonly draft: DraftShot; readonly fact: DraftFact | undefined };

// A sent or a deleted draft is closed: tidy deletes its snapshot file 14 days after this time.
const CLOSING: ReadonlySet<string> = new Set(['draft-sent', 'draft-sent-as-drafted', 'draft-deleted']);

// A sent or a kept draft is compared with the text of its message now.
const factOf = async (deps: DiffDeps, draft: DraftShot, match: DraftMatch, signature: string): Promise<Result<DraftFact | undefined, StepError>> => {
  if (match.kind === 'deleted' || match.kind === 'no-sure-match') return ok(missingFact(draft, match));
  const text = await deps.store.readMessageText(`${deps.storeFolder}/${match.message.note}`, Number.parseInt(match.message.position, 10));
  return text.ok ? ok(textFact(draft, match, text.value, signature)) : err({ step: 'readMessage', cause: text.error.kind, message: text.error.message });
};

const judge = async (deps: DiffDeps, last: LastSnapshot, index: ReadonlyArray<IndexedMessage>): Promise<Result<ReadonlyArray<Judged>, StepError>> => {
  const judged: Judged[] = [];
  for (const draft of last.drafts) {
    const fact = await factOf(deps, draft, matchDraft(draft, last.drafts, index, last.takenAt), last.signature);
    if (!fact.ok) return fact;
    judged.push({ draft, fact: fact.value });
  }
  return ok(judged);
};

const json = (value: unknown): string => `${JSON.stringify(value, undefined, 2)}\n`;

const closings = (deps: DiffDeps, last: LastSnapshot, judged: ReadonlyArray<Judged>): ReadonlyArray<readonly [string, string]> =>
  judged.flatMap(({ draft, fact }) =>
    fact !== undefined && CLOSING.has(fact.kind) ? [[`${last.folder}/${draftFileName(draft.id)}`, json({ ...draft, closedAt: deps.clock.now().toISOString() })] as const] : []
  );

const report = async (
  deps: DiffDeps,
  stamp: string,
  snapshot: string | null,
  facts: ReadonlyArray<DraftFact | MoveFact>,
  closed: ReadonlyArray<readonly [string, string]>
): Promise<Result<DiffSummary, StepError>> => {
  const factsFile = `${deps.home}/runs/${stamp}/learn-facts.jsonl`;
  const written = await writeFiles(deps.files, 'writeFacts', [...closed, [factsFile, facts.map((fact) => `${JSON.stringify(fact)}\n`).join('')]]);
  if (!written.ok) return written;
  deps.logger.info('learn.diff', { facts: facts.length });
  return ok({ snapshot, facts: facts.length, factsFile });
};

export const createDiff =
  (deps: DiffDeps): Diff =>
  async (collectFile) => {
    const collected = await readCollect(deps.files, collectFile);
    if (!collected.ok) return collected;
    const stamp = runStamp(new Date(collected.value.record.startedAt));
    const last = await readLastSnapshot(deps.files, deps.home, stamp);
    if (!last.ok) return last;
    if (last.value === undefined) return report(deps, stamp, null, [], []);
    const index = await readIndex(deps, `${deps.storeFolder}/Mailbox/_meta/messages.jsonl`, 'readMessageIndex', 'no message index in the store');
    if (!index.ok) return index;
    const judged = await judge(deps, last.value, index.value.messages);
    if (!judged.ok) return judged;
    const facts = [...judged.value.flatMap(({ fact }) => fact ?? []), ...moveFacts(last.value.moves, index.value.messages)];
    return report(deps, stamp, last.value.stamp, facts, closings(deps, last.value, judged.value));
  };
