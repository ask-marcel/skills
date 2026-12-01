import type { Result } from './result.ts';
import { err, ok } from './result.ts';
import { isTime } from './run-state.ts';
import { jsonFieldsOf } from './utilities/json-fields.ts';

// The two fields of a collect summary that `done` reads: was the store updated, and when did the collect start.
export type CollectRecord = { readonly ok: boolean; readonly startedAt: string };

export const parseCollectRecord = (text: string): Result<CollectRecord, { readonly message: string }> => {
  const fields = jsonFieldsOf(text);
  if (typeof fields.ok !== 'boolean') return err({ message: 'no ok field' });
  if (!isTime(fields.startedAt)) return err({ message: 'no startedAt time' });
  return ok({ ok: fields.ok, startedAt: new Date(fields.startedAt).toISOString() });
};
