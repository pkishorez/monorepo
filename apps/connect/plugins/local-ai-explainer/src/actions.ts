import { Schema } from 'effect';
import { Action } from '@kestack/connect-plugin';

export const Direction = Schema.Struct({
  count: Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 12 })),
  style: Schema.String.check(Schema.isMaxLength(80)),
  goal: Schema.String.check(Schema.isMaxLength(200)),
  music: Schema.Boolean,
  minutes: Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 2 })),
});
export const Request = Schema.Struct({
  direction: Schema.optionalKey(Direction),
  topic: Schema.Trim.check(Schema.isMinLength(1), Schema.isMaxLength(500)),
  agent: Schema.Literals(['codex', 'claude']),
  model: Schema.Trim.check(Schema.isMaxLength(120)).annotate({
    description:
      'Model ID supported by the chosen agent, or an empty string for its default.',
  }),
  voice: Schema.Literals(['kokoro', 'gemini']),
});
export type Request = typeof Request.Type;
export const Series = Schema.Struct({
  ...Request.fields,
  id: Schema.String,
  createdAt: Schema.Finite,
  state: Schema.Literals(['queued', 'working', 'ready', 'failed']),
  progress: Schema.String,
  sources: Schema.Array(Schema.String),
  lessons: Schema.Array(
    Schema.Struct({
      title: Schema.String,
      url: Schema.NullOr(Schema.String),
      transcript: Schema.String,
    }),
  ),
});
export type Series = typeof Series.Type;
export const create = Action.make('create_explainer', {
  about:
    'Queue a researched video series. Use kokoro for local speech or gemini for paid OpenRouter speech. Call explainer_status with the returned id until ready or failed. Only ready means complete.',
  input: Request.fields,
  output: Series,
  changes: true,
});
export const status = Action.make('explainer_status', {
  about:
    'Get progress, playable lessons and sources by series id. Returns null if unknown.',
  input: { id: Schema.String },
  output: Schema.NullOr(Series),
});
export const list = Action.make('list_explainers', {
  about: 'Find series and job IDs on this Computer.',
  output: Schema.Array(Series),
});
export const retry = Action.make('retry_explainer', {
  about: 'Resume a failed series from the first unfinished lesson.',
  input: { id: Schema.String },
  output: Schema.NullOr(Series),
  changes: true,
});
export const watch = Action.stream('watch', { output: Schema.Array(Series) });

export const KeyState = Schema.Literals([
  'saved',
  'environment',
  'missing',
  'invalid',
  'unavailable',
]);
export const keyStatus = Action.make('openrouter_status', {
  for: 'rpc',
  output: KeyState,
});
export const setKey = Action.make('set_openrouter_key', {
  for: 'rpc',
  input: { key: Schema.NullOr(Schema.String) },
  output: KeyState,
  changes: true,
});

export const CatalogItem = Schema.Struct({
  ...Series.fields,
  watched: Schema.Array(Schema.Finite),
});
export type CatalogItem = typeof CatalogItem.Type;
export const catalog = Action.stream('catalog', {
  output: Schema.Array(CatalogItem),
});
export const watched = Action.make('mark_watched', {
  for: 'rpc',
  changes: true,
  input: { id: Schema.String, lesson: Schema.Int, done: Schema.Boolean },
  output: Schema.Boolean,
});
export const Setup = Schema.Struct({
  id: Schema.String,
  phase: Schema.Literals(['checking', 'ready', 'failed']),
  message: Schema.String,
});
export type Setup = typeof Setup.Type;
export const setup = Action.stream('setup', { output: Schema.Array(Setup) });

export const Edit = Schema.TaggedUnion({
  Create: { id: Schema.String.check(Schema.isUUID()), request: Request },
  Retry: { id: Schema.String },
  Mark: { id: Schema.String, lesson: Schema.Int, done: Schema.Boolean },
});
export type Edit = typeof Edit.Type;
export class ItemUnavailable extends Schema.TaggedError<ItemUnavailable>()(
  'ItemUnavailable',
  { id: Schema.String },
) {}
export const editCatalog = Action.make('edit_catalog', {
  for: 'rpc',
  changes: true,
  input: { edit: Edit },
  output: CatalogItem,
  error: ItemUnavailable,
});
export const queued = (id: string, request: Request): CatalogItem => ({
  ...request,
  id,
  createdAt: Date.now(),
  watched: [],
  state: 'queued',
  progress: 'Queued',
  lessons: [],
  sources: [],
});
export const patchFor = (row: CatalogItem, edit: Edit) => {
  if (edit._tag === 'Retry' && row.state === 'failed')
    return { state: 'queued' as const, progress: 'Queued' };
  if (
    edit._tag === 'Mark' &&
    row.lessons[edit.lesson]?.url &&
    row.watched.includes(edit.lesson) !== edit.done
  )
    return {
      watched: edit.done
        ? [...row.watched, edit.lesson]
        : row.watched.filter((i) => i !== edit.lesson),
    };
  return null;
};

export const Entry = Schema.Struct({
  id: Schema.String,
  course: Schema.String,
  run: Schema.String,
  at: Schema.Finite,
  lesson: Schema.Int,
  kind: Schema.Literals([
    'stage',
    'artifact',
    'agent',
    'timing',
    'position',
    'feedback',
  ]),
  title: Schema.String,
  detail: Schema.String,
});
export type Entry = typeof Entry.Type;
export const positions = Action.stream('positions', {
  output: Schema.Array(Entry),
});
export const journal = Action.stream('journal', {
  output: Schema.Array(Entry),
});
export const position = Action.make('playback_position', {
  for: 'rpc',
  changes: true,
  input: {
    id: Schema.String,
    lesson: Schema.Int,
    seconds: Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0)),
  },
  output: Entry,
  error: ItemUnavailable,
});
export const feedback = Action.make('lesson_feedback', {
  for: 'rpc',
  changes: true,
  input: {
    id: Schema.String,
    lesson: Schema.Int,
    text: Schema.Trim.check(Schema.isMinLength(1), Schema.isMaxLength(2000)),
  },
  output: Entry,
  error: ItemUnavailable,
});
