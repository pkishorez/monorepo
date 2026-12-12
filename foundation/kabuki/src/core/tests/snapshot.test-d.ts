import { Schema } from 'effect';
import { expectTypeOf } from 'vitest';
import { Actor, History, Snapshot } from '../public.ts';
import type { Address, Runtime } from '../public.ts';
import type {
  Entry,
  HistoryEntry,
  Instance,
  LiveInstance,
  SavedSnapshot,
} from '../types.ts';

const File = Actor.define('File', {
  props: { selected: Schema.Boolean },
  message: { Opened: {} },
}).build({ on: { Opened: () => ({}) } });

const Downloads = Actor.define('Downloads', {
  model: { ids: Schema.Array(Schema.String) },
  message: { Set: { ids: Schema.Array(Schema.String) } },
}).build({
  init: () => ({ model: { ids: [] } }),
  children: {
    files: Actor.child(File, {
      each: ({ model }) => model.ids,
      props: () => ({ selected: false }),
    }),
  },
  on: { Set: ({ ids }) => ({ model: { ids } }) },
});

const Light = Actor.define('Light', { model: { on: Schema.Boolean } }).build({
  init: () => ({ model: { on: false } }),
});

const App = Actor.define('App', {
  model: { lit: Schema.Boolean },
  state: { Outside: {}, Inside: { since: Schema.Number } },
  message: { Entered: {}, Left: {} },
}).build({
  init: () => ({ model: { lit: false }, state: { _tag: 'Outside' } }),
  children: {
    light: Actor.child(Light, { while: ({ model }) => model.lit }),
    header: Actor.child(Light),
  },
  states: {
    Outside: {
      on: {
        Entered: (_, { at }) => ({ state: { _tag: 'Inside', since: at } }),
      },
    },
    Inside: {
      children: { downloads: Actor.child(Downloads) },
      on: { Left: () => ({ state: { _tag: 'Outside' } }) },
    },
  },
});

type App = typeof App;
type Downloads = typeof Downloads;
type File = typeof File;
type Light = typeof Light;

declare const runtime: Runtime<App>;
declare const history: History;
const { root } = runtime.snapshot;

expectTypeOf(root).toEqualTypeOf<Instance<App>>();
expectTypeOf(root.actor).toEqualTypeOf<'App'>();
expectTypeOf(root.address).toEqualTypeOf<Address<App>>();
expectTypeOf(root.model).toEqualTypeOf<{ readonly lit: boolean }>();
expectTypeOf(root.invoked).toEqualTypeOf<Readonly<Record<string, number>>>();
expectTypeOf(root.key).toEqualTypeOf<string | undefined>();
expectTypeOf(root.props).toEqualTypeOf<undefined>();
expectTypeOf(runtime.snapshot.at).toEqualTypeOf<number>();
// @ts-expect-error: a Snapshot names no entry
void runtime.snapshot.entry;
// @ts-expect-error: an Instance does not know the entry that started it
void root.started;
// @ts-expect-error: nor the last that changed it
void root.changed;

expectTypeOf(root._tag).toEqualTypeOf<'Outside' | 'Inside'>();
expectTypeOf(root.state).toEqualTypeOf<
  | { readonly _tag: 'Outside' }
  | { readonly _tag: 'Inside'; readonly since: number }
>();
// @ts-expect-error: only Inside holds `since`
void root.state.since;

expectTypeOf(root.children.header).toEqualTypeOf<Instance<Light>>();
expectTypeOf(root.children.light).toEqualTypeOf<Instance<Light> | undefined>();
// @ts-expect-error: a Child written only in Inside is not read before the State is known
void root.children.downloads;

if (root._tag === 'Inside') {
  expectTypeOf(root._tag).toEqualTypeOf<'Inside'>();
  expectTypeOf(root.state).toEqualTypeOf<{
    readonly _tag: 'Inside';
    readonly since: number;
  }>();
  expectTypeOf(root.state.since).toEqualTypeOf<number>();
  expectTypeOf(root.children.downloads).toEqualTypeOf<Instance<Downloads>>();
  expectTypeOf<keyof typeof root.children>().toEqualTypeOf<
    'header' | 'light' | 'downloads'
  >();
  expectTypeOf(root.children.header).toEqualTypeOf<Instance<Light>>();
  expectTypeOf(root.children.light).toEqualTypeOf<
    Instance<Light> | undefined
  >();
  expectTypeOf(root.model).toEqualTypeOf<{ readonly lit: boolean }>();
  expectTypeOf(root.address).toEqualTypeOf<Address<App>>();
} else {
  expectTypeOf(root._tag).toEqualTypeOf<'Outside'>();
  expectTypeOf(root.state).toEqualTypeOf<{ readonly _tag: 'Outside' }>();
  expectTypeOf<keyof typeof root.children>().toEqualTypeOf<
    'header' | 'light'
  >();
  // @ts-expect-error: Outside holds no `since`
  void root.state.since;
  // @ts-expect-error: Outside writes no `downloads`
  void root.children.downloads;
}

type Inside = Extract<Instance<App>, { readonly _tag: 'Inside' }>;
expectTypeOf<Inside['state']>().toEqualTypeOf<{
  readonly _tag: 'Inside';
  readonly since: number;
}>();
expectTypeOf<Inside['children']['downloads']>().toEqualTypeOf<
  Instance<Downloads>
>();
const inside = (instance: Instance<App>): instance is Inside =>
  instance._tag === 'Inside';
if (inside(root))
  expectTypeOf(root.children.downloads).toEqualTypeOf<Instance<Downloads>>();
switch (root._tag) {
  case 'Outside':
    // @ts-expect-error: Outside writes no `downloads`
    void root.children.downloads;
    break;
  case 'Inside':
    expectTypeOf(root.children.downloads.model.ids).toEqualTypeOf<
      ReadonlyArray<string>
    >();
    break;
  default:
    expectTypeOf(root).toEqualTypeOf<never>();
}

declare const downloads: Instance<Downloads>;
expectTypeOf(downloads._tag).toEqualTypeOf<'Single'>();
expectTypeOf(downloads.state).toEqualTypeOf<{ readonly _tag: 'Single' }>();

expectTypeOf(downloads.children.files).toEqualTypeOf<
  ReadonlyArray<Instance<File> & { readonly key: string }>
>();
const file = downloads.children.files[0]!;
expectTypeOf(file.key).toEqualTypeOf<string>();
expectTypeOf(file.address).toEqualTypeOf<Address<File>>();
expectTypeOf(file.props).toEqualTypeOf<
  { readonly selected: boolean } | undefined
>();

expectTypeOf(runtime.at(root.address)).toEqualTypeOf<
  LiveInstance<App> | undefined
>();
expectTypeOf(runtime.at(file.address)).toEqualTypeOf<
  LiveInstance<File> | undefined
>();
runtime.at(root.address)?.send({ _tag: 'Entered' });
runtime.at(downloads.address)?.send({ _tag: 'Set', ids: ['a'] });
runtime.at(file.address)?.send({ _tag: 'Opened' });
// @ts-expect-error: a File takes no `Set`
runtime.at(file.address)?.send({ _tag: 'Set', ids: [] });
// @ts-expect-error: the root takes no `Opened`
runtime.at(root.address)?.send({ _tag: 'Opened' });

expectTypeOf(Snapshot.at(runtime.snapshot, file.address)).toEqualTypeOf<
  Instance<File> | undefined
>();
const found = Snapshot.at(runtime.snapshot, root.address);
expectTypeOf(found).toEqualTypeOf<Instance<App> | undefined>();
if (found?._tag === 'Inside')
  expectTypeOf(found.children.downloads).toEqualTypeOf<Instance<Downloads>>();

declare const entry: Entry;
declare const saved: SavedSnapshot;
expectTypeOf(Snapshot.init(App)).toEqualTypeOf<Snapshot<App>>();
expectTypeOf(Snapshot.next(App, runtime.snapshot, entry).snapshot).toExtend<
  Snapshot<App>
>();
expectTypeOf(Snapshot.load(App, saved)).toEqualTypeOf<Snapshot<App>>();
expectTypeOf(
  Snapshot.save(App, runtime.snapshot),
).toEqualTypeOf<SavedSnapshot>();
expectTypeOf(History.snapshot(App, history)).toEqualTypeOf<Snapshot<App>>();
expectTypeOf(History.snapshot(App, history, 3)).toEqualTypeOf<Snapshot<App>>();
expectTypeOf(
  Snapshot.at(History.snapshot(App, history, null), downloads.address),
).toEqualTypeOf<Instance<Downloads> | undefined>();
expectTypeOf(History.init(runtime.snapshot)).toEqualTypeOf<History>();
expectTypeOf(history.start).toEqualTypeOf<Snapshot>();
expectTypeOf(
  History.entries(history).filter((sent) => sent.to === file.address),
).toEqualTypeOf<Array<HistoryEntry>>();
// @ts-expect-error: an entry has an id only in a History
void entry.id;

const any: Instance = root;
expectTypeOf(any._tag).toEqualTypeOf<string>();
expectTypeOf(any.key).toEqualTypeOf<string | undefined>();
expectTypeOf(any.actor).toEqualTypeOf<string>();
expectTypeOf(any.state).toEqualTypeOf<{ readonly _tag: string }>();
expectTypeOf(any.model).toEqualTypeOf<unknown>();
expectTypeOf(any.children).toEqualTypeOf<
  Readonly<Record<string, Instance | ReadonlyArray<Instance>>>
>();
const anySnapshot: Snapshot = runtime.snapshot;
const anyRuntime: Runtime = runtime;
void anySnapshot;
void anyRuntime;
