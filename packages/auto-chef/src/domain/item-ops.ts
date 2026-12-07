import { isDay } from './calendar-day.ts';
import type { Item, ItemBook, ItemKeys, ItemKind, ItemLinks } from './items.ts';
import { ITEM_KINDS, KEY_NAMES, LINK_NAMES } from './items.ts';
import type { Result } from './result.ts';
import { err, ok } from './result.ts';
import { jsonFieldsOf } from './utilities/json-fields.ts';

// The fields that an add or an update can give. An update changes only the fields that it names.
type ItemFields = {
  readonly title?: string;
  readonly due?: string | null;
  readonly who?: string | null;
  readonly keys?: ItemKeys;
  readonly links?: ItemLinks;
  readonly why?: string;
};
type CloseState = 'done' | 'no-answer' | 'dropped';
export type ItemOperation =
  | (ItemFields & { readonly op: 'add'; readonly id?: number; readonly kind: ItemKind; readonly title: string })
  | (ItemFields & { readonly op: 'update'; readonly id: number })
  | { readonly op: 'close'; readonly id: number; readonly state: CloseState; readonly why?: string };

export type ItemChange = { readonly op: ItemOperation['op']; readonly id: number; readonly result: 'created' | 'updated' | 'reopened' | 'closed' };

const CLOSED_STATES: ReadonlySet<string> = new Set(['done', 'no-answer', 'dropped']);

type Fields = Readonly<Record<string, unknown>>;
type Checked<T> = Result<T, string>;

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const isDayText = (value: unknown): boolean => typeof value === 'string' && isDay(value);
// A field that is not given, or null, or a value that passes the check.
const nullable = (value: unknown, check: (value: unknown) => boolean): boolean => value === undefined || value === null || check(value);
// The title: needed for an add; when an update gives it, a text.
const titleOk = (title: unknown, needed: boolean): boolean => (title === undefined ? !needed : isText(title));

const textMap = (value: unknown, names: ReadonlyArray<string>, field: string): Checked<Readonly<Record<string, string>> | undefined> => {
  if (value === undefined) return ok(undefined);
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return err(`${field} must be an object`);
  for (const [name, text] of Object.entries(value)) {
    if (!names.includes(name)) return err(`${field} can hold ${names.slice(0, -1).join(', ')} and ${names.at(-1) ?? ''}`);
    if (!isText(text)) return err(`${field}.${name} must be a text`);
  }
  return ok(value as Readonly<Record<string, string>>);
};

// The first rule that a field breaks, or undefined.
const scalarError = (raw: Fields, needTitle: boolean): string | undefined => {
  const rules: ReadonlyArray<readonly [boolean, string]> = [
    [titleOk(raw['title'], needTitle), 'title must be a text'],
    [nullable(raw['due'], isDayText), 'due must be a day YYYY-MM-DD'],
    [nullable(raw['who'], (who) => typeof who === 'string'), 'who must be a text'],
    [raw['why'] === undefined || typeof raw['why'] === 'string', 'why must be a text'],
  ];
  return rules.find(([valid]) => !valid)?.[1];
};

const fieldsOf = (raw: Fields, needTitle: boolean): Checked<ItemFields> => {
  const scalar = scalarError(raw, needTitle);
  if (scalar !== undefined) return err(scalar);
  const keys = textMap(raw['keys'], KEY_NAMES, 'keys');
  if (!keys.ok) return keys;
  const links = textMap(raw['links'], LINK_NAMES, 'links');
  if (!links.ok) return links;
  const given = { title: raw['title'], due: raw['due'], who: raw['who'], why: raw['why'], keys: keys.value, links: links.value };
  return ok(Object.fromEntries(Object.entries(given).filter(([, value]) => value !== undefined)) as ItemFields);
};

const idOf = (value: unknown): Checked<number> => (typeof value === 'number' && Number.isSafeInteger(value) && value >= 1 ? ok(value) : err('id must be a whole number from 1'));

const closeOf = (raw: Fields): Checked<ItemOperation> => {
  const id = idOf(raw['id']);
  if (!id.ok) return id;
  const state = raw['state'];
  if (typeof state !== 'string' || !CLOSED_STATES.has(state)) return err('state must be done, no-answer or dropped');
  const why = raw['why'];
  if (why !== undefined && typeof why !== 'string') return err('why must be a text');
  return ok({ op: 'close', id: id.value, state: state as CloseState, ...(why !== undefined && { why }) });
};

const updateOf = (raw: Fields): Checked<ItemOperation> => {
  const id = idOf(raw['id']);
  if (!id.ok) return id;
  const fields = fieldsOf(raw, false);
  return fields.ok ? ok({ op: 'update', id: id.value, ...fields.value }) : fields;
};

const addOf = (raw: Fields): Checked<ItemOperation> => {
  const kind = raw['kind'];
  if (typeof kind !== 'string' || !(ITEM_KINDS as ReadonlyArray<string>).includes(kind)) return err('kind must be action, decision, task or waiting');
  const id = raw['id'] === undefined ? ok(undefined) : idOf(raw['id']);
  if (!id.ok) return id;
  const fields = fieldsOf(raw, true);
  if (!fields.ok) return fields;
  return ok({ op: 'add', kind: kind as ItemKind, title: fields.value.title ?? '', ...fields.value, ...(id.value !== undefined && { id: id.value }) });
};

const OPERATIONS: Readonly<Record<string, (raw: Fields) => Checked<ItemOperation>>> = { add: addOf, update: updateOf, close: closeOf };

const operationOf = (raw: Fields): Checked<ItemOperation> => {
  const op = raw['op'];
  const read = typeof op === 'string' && Object.hasOwn(OPERATIONS, op) ? OPERATIONS[op] : undefined;
  return read === undefined ? err('op must be add, update or close') : read(raw);
};

// The operations file of the agent: `{ "operations": [...] }`. Each operation must be valid: one bad operation
// refuses the whole file, so that the item file never changes in part.
export const parseOperations = (text: string): Result<ReadonlyArray<ItemOperation>, { readonly message: string }> => {
  const list = jsonFieldsOf(text).operations;
  if (!Array.isArray(list)) return err({ message: 'the input has no list of operations' });
  const operations: ItemOperation[] = [];
  for (const [index, raw] of list.entries()) {
    const operation = operationOf(typeof raw === 'object' && raw !== null ? (raw as Fields) : {});
    if (!operation.ok) return err({ message: `operation ${index + 1}: ${operation.error}` });
    operations.push(operation.value);
  }
  return ok(operations);
};

// An add names the same item when the kind is the same and one source key is the same: an open item, or a no-answer
// item (a newer mail opens it again). A done or dropped item is history: the same thread gives a new item.
const sameItem = (item: Item, kind: ItemKind, keys: ItemKeys): boolean =>
  item.kind === kind && (item.state === 'open' || item.state === 'no-answer') && KEY_NAMES.some((name) => keys[name] !== undefined && item.keys[name] === keys[name]);

const withFields = (item: Item, fields: ItemFields, now: string): Item => ({
  ...item,
  ...(fields.title !== undefined && { title: fields.title }),
  ...(fields.due !== undefined && { due: fields.due }),
  ...(fields.who !== undefined && { who: fields.who }),
  ...(fields.why !== undefined && { why: fields.why }),
  keys: { ...item.keys, ...fields.keys },
  links: { ...item.links, ...fields.links },
  updated: now,
});

type Step = { readonly book: ItemBook; readonly change: ItemChange };

const replaced = (book: ItemBook, item: Item): ReadonlyArray<Item> => book.items.map((one) => (one.id === item.id ? item : one));

const added = (book: ItemBook, operation: Extract<ItemOperation, { readonly op: 'add' }>, now: string): Checked<Step> => {
  if (operation.id !== undefined && book.items.some((item) => item.id === operation.id)) return err(`id ${operation.id} is in use: update it`);
  const same = operation.id === undefined ? book.items.find((item) => sameItem(item, operation.kind, operation.keys ?? {})) : undefined;
  if (same !== undefined) {
    const reopened = same.state === 'no-answer';
    const item = { ...withFields(same, operation, now), ...(reopened && { state: 'open' as const, closed: null }) };
    return ok({ book: { ...book, items: replaced(book, item) }, change: { op: 'add', id: same.id, result: reopened ? 'reopened' : 'updated' } });
  }
  const id = operation.id ?? book.nextId;
  const base: Item = {
    id,
    kind: operation.kind,
    state: 'open',
    title: operation.title,
    due: null,
    who: null,
    keys: {},
    links: {},
    since: now,
    updated: now,
    closed: null,
    why: null,
  };
  const item = withFields(base, operation, now);
  return ok({ book: { nextId: Math.max(book.nextId, id + 1), items: [...book.items, item] }, change: { op: 'add', id, result: 'created' } });
};

const step = (book: ItemBook, operation: ItemOperation, now: string): Checked<Step> => {
  if (operation.op === 'add') return added(book, operation, now);
  const item = book.items.find((one) => one.id === operation.id);
  if (item === undefined) return err(`no item ${operation.id}`);
  if (operation.op === 'update')
    return ok({ book: { ...book, items: replaced(book, withFields(item, operation, now)) }, change: { op: 'update', id: item.id, result: 'updated' } });
  const closed: Item = { ...item, state: operation.state, closed: now, updated: now, ...(operation.why !== undefined && { why: operation.why }) };
  return ok({ book: { ...book, items: replaced(book, closed) }, change: { op: 'close', id: item.id, result: 'closed' } });
};

// Applies the operations in their order: an operation can name an item that an earlier one added.
export const applyOperations = (
  book: ItemBook,
  operations: ReadonlyArray<ItemOperation>,
  now: string
): Result<{ readonly book: ItemBook; readonly changes: ReadonlyArray<ItemChange> }, { readonly message: string }> => {
  let current = book;
  const changes: ItemChange[] = [];
  for (const [index, operation] of operations.entries()) {
    const next = step(current, operation, now);
    if (!next.ok) return err({ message: `operation ${index + 1}: ${next.error}` });
    current = next.value.book;
    changes.push(next.value.change);
  }
  return ok({ book: current, changes });
};
