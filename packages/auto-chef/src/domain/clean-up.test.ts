import { describe, expect, it } from 'bun:test';
import type { CleanUp } from './clean-up.ts';
import { checkCleanUp, cleanUpOf, cleanUpStatus, isCleanUpForm } from './clean-up.ts';
import { parseFolderRules } from './folder-rules.ts';
import type { InboxList } from './inbox-list.ts';

const RULES = parseFolderRules('| Folder | Role |\n|---|---|\n| Inbox | inbox |\n| Waiting | waiting for others |\n| Archive 2026 | archive |\n| To do | own action |');

const listOf = (count: number, folders: ReadonlyArray<string> = ['Inbox']): InboxList => ({
  at: '2026-12-08T01:58:00.000Z',
  folders,
  threads: Array.from({ length: count }, (_, at) => ({ note: `Mailbox/t${at}.md`, subject: `S${at}`, last: '2026-12-07T08:00:00Z' })),
});

// C1: 34 Inbox threads, 12 + 8 moves, 14 stay with a reason.
const GOOD: CleanUp = {
  inbox: 34,
  moves: [
    { folder: 'Waiting', count: 12 },
    { folder: 'archive 2026', count: 8 },
  ],
  stay: [{ count: 14, reason: 'not sure: a customer or a supplier thread' }],
  otherMoves: [],
};

const refusal = (cleanUp: CleanUp): unknown => checkCleanUp(cleanUp, listOf(34), RULES);

describe('the form of the clean-up counts', () => {
  it('takes the inbox count with or without the lists, and gives each list', () => {
    expect(isCleanUpForm({ inbox: 0 })).toBe(true);
    expect(cleanUpOf({ inbox: 0, more: 1 })).toEqual({ inbox: 0, moves: [], stay: [], otherMoves: [] });
    const full = { ...GOOD, otherMoves: [{ from: 'To do', folder: 'Archive 2026', count: 3, extra: 'x' }] };
    expect(isCleanUpForm(full)).toBe(true);
    expect(cleanUpOf(full)).toEqual({ ...GOOD, otherMoves: [{ from: 'To do', folder: 'Archive 2026', count: 3 }] });
  });

  it('refuses each field of the wrong form', () => {
    const wrong: ReadonlyArray<unknown> = [
      null,
      [],
      'counts',
      {},
      { inbox: -1 },
      { inbox: 1.5 },
      { inbox: '3' },
      { inbox: 3, moves: {} },
      { inbox: 3, moves: [{ folder: ' ', count: 1 }] },
      { inbox: 3, moves: [{ folder: 'Waiting', count: 0 }] },
      { inbox: 3, moves: [null] },
      { inbox: 3, stay: [{ count: 1 }] },
      { inbox: 3, stay: [{ count: 0, reason: 'x' }] },
      { inbox: 3, otherMoves: [{ folder: 'Archive 2026', count: 1 }] },
      { inbox: 3, otherMoves: [{ from: 'To do', folder: '', count: 1 }] },
      { inbox: 3, otherMoves: [{ from: 'To do', folder: 'Archive 2026', count: 2.5 }] },
    ];
    for (const value of wrong) expect([value, isCleanUpForm(value)]).toEqual([value, false]);
  });
});

describe('the clean-up check of plan', () => {
  it('C1: counts that agree with the Inbox list pass', () => {
    expect(checkCleanUp(GOOD, listOf(34), RULES)).toEqual({ ok: true, value: { kind: 'ok', atCollect: 34 } });
  });

  it('C2: no counts give missing, with or without an Inbox list', () => {
    expect(checkCleanUp(null, listOf(3), RULES)).toEqual({ ok: true, value: { kind: 'missing' } });
    expect(checkCleanUp(null, undefined, [])).toEqual({ ok: true, value: { kind: 'missing' } });
  });

  it('C3: an Inbox count that is not the count of the list refuses', () => {
    expect(refusal({ ...GOOD, inbox: 30 })).toEqual({ ok: false, error: { message: 'cleanUp: you sorted 30 Inbox threads, the Inbox had 34 at the collect' } });
  });

  it('C4: moves and stays that do not add up to the Inbox count refuse', () => {
    expect(refusal({ ...GOOD, stay: [{ count: 6, reason: 'not sure' }] })).toEqual({ ok: false, error: { message: 'cleanUp: 20 moves and 6 stay give 26, not 34' } });
    expect(refusal({ ...GOOD, stay: [{ count: 15, reason: 'not sure' }] })).toEqual({ ok: false, error: { message: 'cleanUp: 20 moves and 15 stay give 35, not 34' } });
  });

  it('C5: 0 moves and no stay group with threads in the Inbox refuse', () => {
    expect(refusal({ inbox: 34, moves: [], stay: [], otherMoves: [] })).toEqual({ ok: false, error: { message: 'cleanUp: 0 moves and 0 stay give 0, not 34' } });
  });

  it('C6: a group that stays with no reason, or with no move rule as its reason, refuses', () => {
    const message = 'cleanUp: each group that stays needs a reason. No move rule is not a reason';
    for (const reason of ['', '  ', 'No move rules yet', 'no rule for it', 'there are no rules']) {
      const cleanUp = {
        ...GOOD,
        stay: [
          { count: 4, reason: 'not sure' },
          { count: 10, reason },
        ],
      };
      expect([reason, refusal(cleanUp)]).toEqual([reason, { ok: false, error: { message } }]);
    }
    expect(refusal({ ...GOOD, stay: [{ count: 14, reason: 'the rules of the customer are not clear' }] })).toEqual({ ok: true, value: { kind: 'ok', atCollect: 34 } });
  });

  it('C7: a move to a folder that is not in folder-rules.md, or to the Inbox, refuses', () => {
    expect(
      refusal({
        ...GOOD,
        moves: [
          { folder: 'Waiting', count: 12 },
          { folder: 'Archiv', count: 8 },
        ],
      })
    ).toEqual({
      ok: false,
      error: { message: 'cleanUp: Archiv is not a folder of folder-rules.md with a role other than inbox' },
    });
    expect(refusal({ ...GOOD, moves: [{ folder: 'Inbox', count: 20 }] })).toEqual({
      ok: false,
      error: { message: 'cleanUp: Inbox is not a folder of folder-rules.md with a role other than inbox' },
    });
  });

  it('C8: an empty Inbox with no move and no stay passes', () => {
    expect(checkCleanUp({ inbox: 0, moves: [], stay: [], otherMoves: [] }, listOf(0), RULES)).toEqual({ ok: true, value: { kind: 'ok', atCollect: 0 } });
  });

  it('C9: no Inbox list, or a list with no Inbox folder, gives not checked', () => {
    expect(checkCleanUp(GOOD, undefined, RULES)).toEqual({ ok: true, value: { kind: 'not-checked', why: 'no Inbox list of changes' } });
    expect(checkCleanUp(GOOD, listOf(0, []), RULES)).toEqual({ ok: true, value: { kind: 'not-checked', why: 'no Inbox folder in folder-rules.md' } });
  });

  it('C20: the moves of the other folders have no sum check, but each target is checked', () => {
    const other = { ...GOOD, otherMoves: [{ from: 'To do', folder: 'Archive 2026', count: 3 }] };
    expect(refusal(other)).toEqual({ ok: true, value: { kind: 'ok', atCollect: 34 } });
    expect(refusal({ ...GOOD, otherMoves: [{ from: 'To do', folder: 'Old', count: 3 }] })).toEqual({
      ok: false,
      error: { message: 'cleanUp: Old is not a folder of folder-rules.md with a role other than inbox' },
    });
  });

  it('the word that plan prints', () => {
    expect(cleanUpStatus({ kind: 'ok', atCollect: 3 })).toBe('ok');
    expect(cleanUpStatus({ kind: 'missing' })).toBe('missing');
    expect(cleanUpStatus({ kind: 'not-checked', why: 'no Inbox list of changes' })).toBe('not checked: no Inbox list of changes');
  });
});
