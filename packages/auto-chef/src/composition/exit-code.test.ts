import { describe, expect, it } from 'bun:test';
import { exitCodeOfCollect } from './exit-code.ts';

const source = (status: 'done' | 'failed' | 'busy'): { status: 'done' | 'failed' | 'busy' } => ({ status });

describe('telling the caller how a collect ended', () => {
  it('a clean collect is done, a failed plugin is done with failures, and a store that was not updated stops the run', () => {
    expect(exitCodeOfCollect({ ok: true, storeBusy: false, sources: [source('done'), source('done')] })).toBe(0);
    expect(exitCodeOfCollect({ ok: true, storeBusy: false, sources: [source('done'), source('failed')] })).toBe(3);
    expect(exitCodeOfCollect({ ok: false, storeBusy: false, sources: [source('failed'), source('done')] })).toBe(1);
  });

  it('a busy store is done with failures: the run goes on with the store as it is', () => {
    expect(exitCodeOfCollect({ ok: false, storeBusy: true, sources: [source('busy'), source('done')] })).toBe(3);
  });
});
