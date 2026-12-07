import { jsonFieldsOf } from './utilities/json-fields.ts';

// One occurrence of `Calendar/_agenda.jsonl` of decant: the times are UTC.
export type AgendaRow = {
  readonly eventId: string;
  readonly start: string;
  readonly end: string;
  readonly subject: string;
  // `accepted`, `tentativelyAccepted`, `declined`, `organizer`, `none`, or '' when decant gives none.
  readonly response: string;
  readonly cancelled: boolean;
};

const isTime = (value: unknown): value is string => typeof value === 'string' && !Number.isNaN(Date.parse(value));

const textOf = (value: unknown): string => (typeof value === 'string' ? value : '');

const rowOf = (fields: Readonly<Record<string, unknown>>): AgendaRow | undefined => {
  const { event_id: eventId, start, end, subject, my_response: response, cancelled } = fields;
  if (typeof eventId !== 'string' || eventId === '' || !isTime(start) || !isTime(end)) return undefined;
  return { eventId, start, end, subject: textOf(subject), response: textOf(response), cancelled: cancelled === true };
};

// The rows of the agenda, and the count of the lines that are not an occurrence.
export const agendaRowsOf = (text: string): { readonly rows: ReadonlyArray<AgendaRow>; readonly badLines: number } => {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== '');
  const rows = lines.flatMap((line) => rowOf(jsonFieldsOf(line)) ?? []);
  return { rows, badLines: lines.length - rows.length };
};

// A meeting that the plan shows: not cancelled, and not declined by the owner.
export const isShown = (row: AgendaRow): boolean => !row.cancelled && row.response !== 'declined';
