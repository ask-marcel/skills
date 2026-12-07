import { describe, expect, it } from 'bun:test';
import { parseOperations } from './item-ops.ts';

const refusal = (operation: unknown): unknown => {
  const parsed = parseOperations(JSON.stringify({ operations: [{ op: 'add', kind: 'task', title: 'First' }, operation] }));
  return parsed.ok ? 'accepted' : parsed.error.message;
};

describe('the operations file of the agent', () => {
  it('reads each kind of operation with only the fields that it gives', () => {
    const operations = [
      {
        op: 'add',
        kind: 'waiting',
        title: 'The contract',
        due: '2026-12-11',
        who: 'Sender One',
        why: 'signed copy',
        keys: { message: '<m1@example.test>' },
        links: { context: 'c.md' },
      },
      { op: 'add', kind: 'action', title: 'Old row', id: 7 },
      { op: 'update', id: 3, due: null, who: null },
      { op: 'update', id: 3 },
      { op: 'close', id: 4, state: 'no-answer' },
      { op: 'close', id: 5, state: 'dropped', why: 'not needed' },
      { op: 'close', id: 6, state: 'done' },
    ];

    expect(parseOperations(JSON.stringify({ operations })) as unknown).toEqual({
      ok: true,
      value: [
        operations[0],
        { op: 'add', kind: 'action', title: 'Old row', id: 7 },
        { op: 'update', id: 3, due: null, who: null },
        { op: 'update', id: 3 },
        { op: 'close', id: 4, state: 'no-answer' },
        { op: 'close', id: 5, state: 'dropped', why: 'not needed' },
        { op: 'close', id: 6, state: 'done' },
      ],
    });
  });

  it('one bad operation refuses the file and names its place and its rule', () => {
    const cases: ReadonlyArray<readonly [unknown, string]> = [
      ['an operation', 'op must be add, update or close'],
      [null, 'op must be add, update or close'],
      [{ op: 3 }, 'op must be add, update or close'],
      [{ op: 'toString' }, 'op must be add, update or close'],
      [{ op: 'add', kind: 3, title: 'x' }, 'kind must be action, decision, task or waiting'],
      [{ op: 'add', kind: 'idea', title: 'x' }, 'kind must be action, decision, task or waiting'],
      [{ op: 'add', kind: 'task' }, 'title must be a text'],
      [{ op: 'add', kind: 'task', title: '  ' }, 'title must be a text'],
      [{ op: 'add', kind: 'task', title: 'x', id: 0 }, 'id must be a whole number from 1'],
      [{ op: 'add', kind: 'task', title: 'x', due: '2026-13-40' }, 'due must be a day YYYY-MM-DD'],
      [{ op: 'add', kind: 'task', title: 'x', due: 20_261_208 }, 'due must be a day YYYY-MM-DD'],
      [{ op: 'add', kind: 'task', title: 'x', who: 3 }, 'who must be a text'],
      [{ op: 'add', kind: 'task', title: 'x', why: null }, 'why must be a text'],
      [{ op: 'add', kind: 'task', title: 'x', keys: null }, 'keys must be an object'],
      [{ op: 'add', kind: 'task', title: 'x', keys: 'CONV-1' }, 'keys must be an object'],
      [{ op: 'add', kind: 'task', title: 'x', keys: ['CONV-1'] }, 'keys must be an object'],
      [{ op: 'add', kind: 'task', title: 'x', keys: { folder: 'x' } }, 'keys can hold thread, message, draft, task and event'],
      [{ op: 'add', kind: 'task', title: 'x', keys: { thread: ' ' } }, 'keys.thread must be a text'],
      [{ op: 'add', kind: 'task', title: 'x', links: { web: 'x' } }, 'links can hold draft and context'],
      [{ op: 'update', id: 1.5 }, 'id must be a whole number from 1'],
      [{ op: 'update', id: '1' }, 'id must be a whole number from 1'],
      [{ op: 'update', id: 1, title: 3 }, 'title must be a text'],
      [{ op: 'close', id: -1, state: 'done' }, 'id must be a whole number from 1'],
      [{ op: 'close', id: 1, state: 'closed' }, 'state must be done, no-answer or dropped'],
      [{ op: 'close', id: 1, state: 3 }, 'state must be done, no-answer or dropped'],
      [{ op: 'close', id: 1, state: 'done', why: 3 }, 'why must be a text'],
    ];
    for (const [operation, rule] of cases) expect([operation, refusal(operation)]).toEqual([operation, `operation 2: ${rule}`]);
    expect(parseOperations('{"operations": {}}')).toEqual({ ok: false, error: { message: 'the input has no list of operations' } });
  });
});
