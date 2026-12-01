import { describe, expect, it } from 'bun:test';
import { renderStoreSetup } from './render-store-setup.ts';

describe('printing the first sync of the store', () => {
  it('the store setup prints as one JSON document with its end, its time, its day and its sources', () => {
    const summary = { ok: true, startedAt: '2026-11-30T08:00:00.000Z', seconds: 600, since: '2026-11-01', sources: ['--mailbox'], lastLine: 'Mailbox: 120 converted.' };

    const printed = renderStoreSetup(summary);

    expect(JSON.parse(printed)).toEqual(summary);
    expect(printed.startsWith(`{${String.fromCodePoint(10)}  "ok": true,`)).toBe(true);
  });
});
