import type { FolderRule } from './folder-rules.ts';
import { isMoveTarget } from './folder-rules.ts';
import type { InboxList } from './inbox-list.ts';
import type { Result } from './result.ts';
import { err, ok } from './result.ts';

// The mail clean-up of a run as counts, not as free text: the Inbox threads that the agent sorted, the moves out of
// the Inbox by target folder, the groups of threads that stay with their reason, and the moves out of the other folders.
// `plan` checks the Inbox counts against the Inbox list of `changes` (`inbox.json`).

export type FolderCount = { readonly folder: string; readonly count: number };
export type StayGroup = { readonly count: number; readonly reason: string };
export type OtherMove = { readonly from: string; readonly folder: string; readonly count: number };
export type CleanUp = {
  readonly inbox: number;
  readonly moves: ReadonlyArray<FolderCount>;
  readonly stay: ReadonlyArray<StayGroup>;
  readonly otherMoves: ReadonlyArray<OtherMove>;
};

// What `plan` knows about the counts of the agent.
export type CleanUpState = { readonly kind: 'ok'; readonly atCollect: number } | { readonly kind: 'missing' } | { readonly kind: 'not-checked'; readonly why: string };

type Fields = Readonly<Record<string, unknown>>;

const fieldsOf = (value: unknown): Fields | undefined => (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Fields) : undefined);
const isWhole = (value: unknown, least: number): boolean => typeof value === 'number' && Number.isSafeInteger(value) && value >= least;
const isName = (value: unknown): boolean => typeof value === 'string' && value.trim() !== '';
const isListOf = (value: unknown, check: (fields: Fields) => boolean): boolean => value === undefined || (Array.isArray(value) && value.every((one) => check(fieldsOf(one) ?? {})));

// The form of the field `cleanUp` of the text file. A missing list is empty. The reasons are checked later (A3).
export const isCleanUpForm = (value: unknown): boolean => {
  const fields = fieldsOf(value);
  if (fields === undefined || !isWhole(fields['inbox'], 0)) return false;
  return (
    isListOf(fields['moves'], (one) => isName(one['folder']) && isWhole(one['count'], 1)) &&
    isListOf(fields['stay'], (one) => typeof one['reason'] === 'string' && isWhole(one['count'], 1)) &&
    isListOf(fields['otherMoves'], (one) => isName(one['from']) && isName(one['folder']) && isWhole(one['count'], 1))
  );
};

// The counts of a field that passed `isCleanUpForm`, with each list, and only the fields that the code reads.
export const cleanUpOf = (value: unknown): CleanUp => {
  const fields = fieldsOf(value) ?? {};
  const listOf = (name: string): ReadonlyArray<Fields> => (Array.isArray(fields[name]) ? (fields[name] as ReadonlyArray<Fields>) : []);
  return {
    inbox: fields['inbox'] as number,
    moves: listOf('moves').map((one) => ({ folder: one['folder'] as string, count: one['count'] as number })),
    stay: listOf('stay').map((one) => ({ count: one['count'] as number, reason: one['reason'] as string })),
    otherMoves: listOf('otherMoves').map((one) => ({ from: one['from'] as string, folder: one['folder'] as string, count: one['count'] as number })),
  };
};

const sumOf = (counts: ReadonlyArray<{ readonly count: number }>): number => counts.reduce((sum, one) => sum + one.count, 0);

// "No move rule (yet)" is not a reason: a sure move needs no rule (`writes.md`, section 8).
const NO_RULE = /\bno\s+(move\s+)?rules?\b/i;
const isReason = (reason: string): boolean => reason.trim() !== '' && !NO_RULE.test(reason);

const problemOf = (cleanUp: CleanUp, list: InboxList, rules: ReadonlyArray<FolderRule>): string | undefined => {
  if (cleanUp.inbox !== list.threads.length) return `you sorted ${cleanUp.inbox} Inbox threads, the Inbox had ${list.threads.length} at the collect`;
  const [moved, stayed] = [sumOf(cleanUp.moves), sumOf(cleanUp.stay)];
  if (moved + stayed !== cleanUp.inbox) return `${moved} moves and ${stayed} stay give ${moved + stayed}, not ${cleanUp.inbox}`;
  if (cleanUp.stay.some((group) => !isReason(group.reason))) return 'each group that stays needs a reason. No move rule is not a reason';
  const wrong = [...cleanUp.moves, ...cleanUp.otherMoves].find((move) => !isMoveTarget(rules, move.folder));
  return wrong === undefined ? undefined : `${wrong.folder} is not a folder of folder-rules.md with a role other than inbox`;
};

// A wrong count refuses the text file. With no counts, or with no Inbox list to check them, the plan is written and says so.
export const checkCleanUp = (cleanUp: CleanUp | null, list: InboxList | undefined, rules: ReadonlyArray<FolderRule>): Result<CleanUpState, { readonly message: string }> => {
  if (cleanUp === null) return ok({ kind: 'missing' });
  if (list === undefined) return ok({ kind: 'not-checked', why: 'no Inbox list of changes' });
  if (list.folders.length === 0) return ok({ kind: 'not-checked', why: 'no Inbox folder in folder-rules.md' });
  const problem = problemOf(cleanUp, list, rules);
  return problem === undefined ? ok({ kind: 'ok', atCollect: list.threads.length }) : err({ message: `cleanUp: ${problem}` });
};

// The word that `plan` prints for the agent.
export const cleanUpStatus = (state: CleanUpState): string => {
  if (state.kind === 'not-checked') return `not checked: ${state.why}`;
  return state.kind;
};
