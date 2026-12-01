import { describe, expect, it } from 'bun:test';
import { exitCodeOfCollect } from './exit-code.ts';

const source = (status: 'done' | 'failed'): { status: 'done' | 'failed' } => ({ status });

describe('telling the caller how a collect ended', () => {
  it('a clean collect is done, a failed plugin is done with failures, and a store that was not updated stops the run', () => {
    expect(exitCodeOfCollect({ ok: true, sources: [source('done'), source('done')] })).toBe(0);
    expect(exitCodeOfCollect({ ok: true, sources: [source('done'), source('failed')] })).toBe(3);
    expect(exitCodeOfCollect({ ok: false, sources: [source('failed'), source('done')] })).toBe(1);
  });
});
