import {
  Effect,
  Layer,
  Queue,
  type Scope,
  Stream,
  SubscriptionRef,
} from 'effect';
import { describe, expect, it } from 'vitest';
import {
  type Computer,
  fakeHost,
  Host,
  Plugin,
  Transports,
} from '@kestack/connect-plugin/ui';
import { Runtime } from '@kestack/kabuki';
import type { InstanceOf, LiveInstance } from '@kestack/kabuki/types';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import { fakeAddress } from '../../services/address/fake/index.ts';
import {
  emptyDevice,
  type FakeDevice,
  fakeOffline,
} from '../../services/offline/fake/index.ts';
import page from '../../index.tsx';
import { type Library, LibraryReplica } from '../index.ts';
import {
  allOf,
  hereOf,
  itemAt,
  type LibraryShape,
  playingItemOf,
} from '../logic/shared/index.ts';
import { serverOn } from '../../../fake.ts';

interface SharedLink {
  readonly id: string;
  readonly url: string;
  readonly at: number;
}

type Answer = 'answers' | 'waits' | 'fails';

const openedWith = (
  options: {
    readonly asked?: string;
    readonly answer?: () => Answer;
    readonly store?: ReturnType<typeof MemoryStore.make>;
    readonly offline?: boolean;
  } = {},
) =>
  Effect.gen(function* () {
    const computers = yield* SubscriptionRef.make<ReadonlyArray<Computer>>([
      { id: 'ada', name: 'Ada-MacBook', online: true },
    ]);
    const ada = yield* serverOn('ada');
    const device = yield* SubscriptionRef.make<FakeDevice>(emptyDevice);
    const links = yield* Queue.unbounded<SharedLink>();
    const taken: Array<string> = [];
    const address = yield* SubscriptionRef.make(options.asked ?? null);
    const protocol = () => {
      const answer = options.answer?.() ?? 'answers';
      return answer === 'answers'
        ? ada.protocol
        : answer === 'waits'
          ? Layer.effectContext(Effect.never)
          : (Layer.effectContext(
              Effect.fail('ada stopped answering'),
            ) as never);
    };
    const app = yield* Runtime.scoped(page.Page.actor, {
      layer: Layer.mergeAll(
        Plugin.layer({
          replicas: [LibraryReplica],
          host: Layer.effect(
            Host,
            Effect.map(Host, (base) => ({
              ...base,
              links: Stream.fromQueue(links),
              takeLink: (id) => Effect.sync(() => void taken.push(id)),
            })),
          ).pipe(
            Layer.provide(
              fakeHost({
                offers: {
                  feel: false,
                  notify: false,
                  download: false,
                  links: true,
                },
              }).layer,
            ),
          ),
          transport: options.offline
            ? Transports.fake({ session: Stream.never, protocol })
            : Transports.fake({ computers, protocol }),
          ...(options.store === undefined ? {} : { store: options.store }),
        }),
        fakeOffline(device, 'blob:fake/video'),
        fakeAddress(address),
      ),
    });
    return { app, ada, computers, device, address, links, taken };
  });

type App = Effect.Success<ReturnType<typeof openedWith>>['app'];

const seen = (app: App) => {
  const { root } = app;
  return root._tag === 'Shown'
    ? (
        root.children as unknown as {
          readonly app: LiveInstance<typeof Library>;
        }
      ).app
    : null;
};

const itemsIn = (app: App) => {
  const now = seen(app);
  return now?.props === undefined
    ? []
    : allOf(now as unknown as InstanceOf<typeof LibraryShape>);
};

const itemIn = (app: App, id: string) => {
  const now = seen(app);
  return now?.props === undefined
    ? null
    : itemAt(now as unknown as InstanceOf<typeof LibraryShape>, {
        computer: 'ada',
        id,
      });
};

const playingIn = (app: App) =>
  playingItemOf(seen(app) as unknown as InstanceOf<typeof LibraryShape>);

const until = (app: App, holds: () => boolean, tries = 400) =>
  Effect.gen(function* () {
    for (let each = 0; each < tries; each++) {
      if (holds()) return;
      yield* Effect.sleep('10 millis');
    }
    throw new Error(`it never held: ${JSON.stringify(seen(app)?.model)}`);
  });

const untilSo = (app: App, holds: Effect.Effect<boolean>) =>
  Effect.gen(function* () {
    for (let each = 0; each < 400; each++) {
      if (yield* holds) return;
      yield* Effect.sleep('10 millis');
    }
    throw new Error(`it never held: ${JSON.stringify(seen(app)?.model)}`);
  });

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const goesAway = (
  computers: SubscriptionRef.SubscriptionRef<ReadonlyArray<Computer>>,
) =>
  SubscriptionRef.set(computers, [
    { id: 'ada', name: 'Ada-MacBook', online: false },
  ]);

const TALK = { computer: 'ada', id: 'talk' } as const;

const four = (app: App) => until(app, () => itemsIn(app).length === 4);

describe('Library', () => {
  it('deletes an item with its copy on this device', () =>
    live(
      Effect.gen(function* () {
        const { app, ada, device } = yield* openedWith();
        yield* four(app);
        seen(app)?.send({ _tag: 'KeepAsked', ...TALK, version: 'original' });
        yield* until(app, () => itemIn(app, 'talk')?.copy?.state === 'kept');
        seen(app)?.send({ _tag: 'RemoveAsked', ...TALK });
        yield* until(app, () => seen(app)?.model.removing !== null);
        expect((yield* ada.client.list_items({})).items).toHaveLength(4);
        seen(app)?.send({ _tag: 'Removed', ...TALK });
        yield* untilSo(
          app,
          Effect.map(
            SubscriptionRef.get(device),
            ({ copies }) => copies.length === 0,
          ),
        );
        expect(itemIn(app, 'talk')).toBeNull();
        expect(
          yield* Effect.flip(ada.client.item_info({ id: 'talk' })),
        ).toBeDefined();
      }),
    ));

  it('drops the copy of a video that was deleted elsewhere', () =>
    live(
      Effect.gen(function* () {
        const { app, ada, device } = yield* openedWith();
        yield* four(app);
        seen(app)?.send({ _tag: 'KeepAsked', ...TALK, version: 'original' });
        yield* until(app, () => itemIn(app, 'talk')?.copy?.state === 'kept');
        yield* ada.client.remove_item({ id: 'talk' });
        yield* untilSo(
          app,
          Effect.map(
            SubscriptionRef.get(device),
            ({ copies }) => copies.length === 0,
          ),
        );
      }),
    ));

  it('keeps the short version with its notes, and removes them together', () =>
    live(
      Effect.gen(function* () {
        const { app, device } = yield* openedWith();
        yield* four(app);
        seen(app)?.send({ _tag: 'WantPicked', ...TALK, want: 'ready' });
        yield* until(app, () => itemIn(app, 'talk')?.trimmedUrl != null);
        yield* until(app, () => itemIn(app, 'talk')?.edit?.state === 'ready');
        seen(app)?.send({ _tag: 'KeepAsked', ...TALK, version: 'trimmed' });
        yield* until(
          app,
          () =>
            itemIn(app, 'talk')?.trimmedCopy?.state === 'kept' &&
            itemIn(app, 'talk')?.notesCopy?.state === 'kept',
        );
        expect(itemIn(app, 'talk')?.copy).toBeNull();
        seen(app)?.send({ _tag: 'CopiesRemoved', ...TALK });
        yield* untilSo(
          app,
          Effect.map(
            SubscriptionRef.get(device),
            ({ copies }) => copies.length === 0,
          ),
        );
      }),
    ));

  it('keeps the notes again once the video is cut again', () =>
    live(
      Effect.gen(function* () {
        const { app, device } = yield* openedWith();
        yield* four(app);
        const cut = () =>
          Effect.gen(function* () {
            const before = itemIn(app, 'talk')?.edit?.askedAt;
            seen(app)?.send({ _tag: 'TrimAsked', ...TALK, choice: 'light' });
            yield* until(app, () => {
              const edit = itemIn(app, 'talk')?.edit;
              return edit?.state === 'ready' && edit.askedAt !== before;
            });
            return `ada:talk:notes:${itemIn(app, 'talk')?.edit?.askedAt}`;
          });
        const notes = yield* cut();
        seen(app)?.send({ _tag: 'KeepAsked', ...TALK, version: 'original' });
        yield* until(
          app,
          () =>
            itemIn(app, 'talk')?.notesCopy?.key === notes &&
            itemIn(app, 'talk')?.notesCopy?.state === 'kept',
        );
        const again = yield* cut();
        expect(again).not.toBe(notes);
        yield* untilSo(
          app,
          Effect.map(SubscriptionRef.get(device), ({ copies }) => {
            const keys = copies.map(({ key }) => key);
            return keys.includes(again) && !keys.includes(notes);
          }),
        );
        expect(itemIn(app, 'talk')?.copy?.state).toBe('kept');
      }),
    ));

  it('keeps the copies of a Computer that goes away', () =>
    live(
      Effect.gen(function* () {
        const { app, computers, device } = yield* openedWith();
        yield* four(app);
        seen(app)?.send({ _tag: 'KeepAsked', ...TALK, version: 'original' });
        yield* until(app, () => itemIn(app, 'talk')?.copy?.state === 'kept');
        yield* goesAway(computers);
        yield* until(app, () => itemIn(app, 'talk')?.online === false);
        yield* Effect.sleep('50 millis');
        expect((yield* SubscriptionRef.get(device)).copies).toHaveLength(1);
      }),
    ));

  it('says so when its Computer goes away before a folder is picked', () =>
    live(
      Effect.gen(function* () {
        const { app, computers } = yield* openedWith();
        yield* four(app);
        seen(app)?.send({ _tag: 'Finished', ...TALK });
        yield* until(app, () => itemIn(app, 'talk')?.next === false);
        seen(app)?.send({ _tag: 'MoveOpened', ...TALK });
        yield* until(app, () => seen(app)?.model.filing?.id === 'talk');
        yield* goesAway(computers);
        yield* until(app, () => itemIn(app, 'talk')?.online === false);
        seen(app)?.send({ _tag: 'Moved', ...TALK, folder: 'Trips' });
        yield* until(app, () => seen(app)?.model.filing === null);
        expect(seen(app)?.model.notice).toMatchObject({
          text: 'Not moved. Ada-MacBook is away',
          undo: null,
        });
        expect(itemIn(app, 'talk')?.folder).toBeNull();
      }),
    ));

  it('puts a shared link it has already in Up next, and saves no second one', () =>
    live(
      Effect.gen(function* () {
        const { app, ada, links, taken } = yield* openedWith();
        yield* four(app);
        yield* Queue.offer(links, {
          id: 'l1',
          url: 'https://essays.example.com/on-quiet?utm_source=x',
          at: 0,
        });
        yield* until(app, () => itemIn(app, 'essay')?.next === true);
        yield* until(app, () => taken.length === 1);
        expect(seen(app)?.model.notice?.text).toBe('Put in Up next');
        expect((yield* ada.client.list_items({})).items).toHaveLength(4);
      }),
    ));

  it('shows every Computer again once the one it showed is gone', () =>
    live(
      Effect.gen(function* () {
        const { app } = yield* openedWith();
        yield* four(app);
        seen(app)?.send({ _tag: 'ComputerPicked', computer: 'gone' });
        yield* until(app, () => seen(app)?.model.computer === 'gone');
        expect(
          hereOf(seen(app) as unknown as InstanceOf<typeof LibraryShape>),
        ).toHaveLength(4);
      }),
    ));

  it('stays in a folder it can’t rename, because its Computer is away', () =>
    live(
      Effect.gen(function* () {
        const { app, computers } = yield* openedWith();
        yield* four(app);
        seen(app)?.send({ _tag: 'PlacePicked', place: 'Trips' });
        yield* goesAway(computers);
        yield* until(app, () => itemIn(app, 'talk')?.online === false);
        seen(app)?.send({ _tag: 'FolderRenamed', from: 'Trips', to: 'Away' });
        yield* Effect.sleep('50 millis');
        expect(seen(app)?.model.place).toBe('Trips');
      }),
    ));

  it('goes on playing the video a person watches once the short one is made', () =>
    live(
      Effect.gen(function* () {
        const { app } = yield* openedWith();
        yield* four(app);
        seen(app)?.send({ _tag: 'ItemOpened', ...TALK });
        yield* until(app, () => seen(app)?.children.playing.length === 1);
        const opened = () => seen(app)!.children.playing[0]!;
        opened().send({ _tag: 'Started', version: 'original' });
        opened().send({ _tag: 'ShortenAsked', choice: 'normal' });
        yield* until(app, () => itemIn(app, 'talk')?.edit?.state === 'ready');
        expect(opened().model?.version).toBe('original');
      }),
    ));

  it('changes nothing on a Computer that is away', () =>
    live(
      Effect.gen(function* () {
        const { app, ada, computers } = yield* openedWith();
        yield* four(app);
        yield* goesAway(computers);
        yield* until(app, () => itemIn(app, 'talk')?.online === false);
        seen(app)?.send({ _tag: 'Finished', ...TALK });
        seen(app)?.send({ _tag: 'KeepAsked', ...TALK, version: 'original' });
        seen(app)?.send({ _tag: 'Removed', ...TALK });
        yield* Effect.sleep('50 millis');
        expect(itemIn(app, 'talk')).toMatchObject({ next: true, copy: null });
        expect(seen(app)?.model.notice).toBeNull();
        const { items } = yield* ada.client.list_items({});
        expect(items).toHaveLength(4);
      }),
    ));

  it('is done with a video that ends as it plays, and leaves it on screen', () =>
    live(
      Effect.gen(function* () {
        const { app, ada } = yield* openedWith();
        yield* four(app);
        seen(app)?.send({ _tag: 'ItemOpened', ...TALK });
        yield* until(app, () => seen(app)?.children.playing.length === 1);
        seen(app)?.children.playing[0]?.send({ _tag: 'VideoEnded' });
        yield* until(app, () => seen(app)?.model.notice?.move?.id === 'talk');
        expect(playingIn(app)?.id).toBe('talk');
        yield* until(app, () => itemIn(app, 'talk')?.watched === 1);
        const talk = yield* ada.client.item_info({ id: 'talk' });
        expect(talk).toMatchObject({ next: false, watched: 1 });
      }),
    ));

  it('keeps a bookmark’s folder while it is up next, and puts it back there', () =>
    live(
      Effect.gen(function* () {
        const { app } = yield* openedWith();
        yield* four(app);
        const essay = { computer: 'ada', id: 'essay' } as const;
        seen(app)?.send({ _tag: 'NextPicked', ...essay });
        yield* until(app, () => itemIn(app, 'essay')?.next === true);
        seen(app)?.send({ _tag: 'Finished', ...essay });
        yield* until(app, () => itemIn(app, 'essay')?.next === false);
        expect(itemIn(app, 'essay')?.folder).toBe('Trips');
        expect(seen(app)?.model.notice?.text).toBe('Done, back in Trips');
        expect(seen(app)?.model.notice?.move).toBeNull();
      }),
    ));

  it('reads the summary of a bookmark it opens', () =>
    live(
      Effect.gen(function* () {
        const { app } = yield* openedWith({ asked: 'example.com/post' });
        yield* four(app);
        yield* until(app, () => seen(app)?.model.draft !== null);
        seen(app)?.send({ _tag: 'SaveAsked' });
        const post = () =>
          itemsIn(app).find(({ url }) => url === 'https://example.com/post');
        yield* until(app, () => post()?.state === 'ready');
        seen(app)?.send({
          _tag: 'ItemOpened',
          computer: 'ada',
          id: post()!.id,
        });
        yield* until(
          app,
          () =>
            seen(app)?.children.opened[0]?.data?.read?.value?.notes?.summary
              .ready === true,
        );
      }),
    ));

  it('drops the link it was opened with once it is saved', () =>
    live(
      Effect.gen(function* () {
        const { app, address } = yield* openedWith({
          asked: 'https://youtu.be/dQw4w9WgXcQ?si=1',
        });
        yield* four(app);
        yield* until(app, () => seen(app)?.model.draft !== null);
        seen(app)?.send({ _tag: 'SaveAsked' });
        yield* until(app, () =>
          itemsIn(app).some(
            ({ url }) => url === 'https://youtu.be/dQw4w9WgXcQ',
          ),
        );
        yield* until(app, () => seen(app)?.model.draft === null);
        expect(yield* SubscriptionRef.get(address)).toBeNull();
      }),
    ));

  it('saves nothing while the form holds something that is not a link', () =>
    live(
      Effect.gen(function* () {
        const { app, address } = yield* openedWith({ asked: 'not a link' });
        yield* four(app);
        yield* until(app, () => seen(app)?.model.draft !== null);
        seen(app)?.send({ _tag: 'SaveAsked' });
        yield* Effect.sleep('50 millis');
        expect(seen(app)?.model.draft?.url).toBe('not a link');
        expect(itemsIn(app)).toHaveLength(4);
        expect(yield* SubscriptionRef.get(address)).toBe('not a link');
      }),
    ));

  it('shows a saved link at once, before its Computer answers', () =>
    live(
      Effect.gen(function* () {
        let answer: Answer = 'answers';
        const { app } = yield* openedWith({ answer: () => answer });
        yield* four(app);
        answer = 'waits';
        seen(app)?.send({ _tag: 'AddOpened' });
        seen(app)?.send({ _tag: 'Drafted', url: 'vimeo.com/22' });
        seen(app)?.send({ _tag: 'SaveAsked' });
        yield* until(app, () =>
          itemsIn(app).some(
            ({ url, state, pending }) =>
              url === 'https://vimeo.com/22' && state === 'queued' && pending,
          ),
        );
      }),
    ));

  it('takes a move back, to try once more, when its Computer fails', () =>
    live(
      Effect.gen(function* () {
        let answer: Answer = 'answers';
        const { app } = yield* openedWith({ answer: () => answer });
        yield* four(app);
        answer = 'fails';
        seen(app)?.send({ _tag: 'Finished', ...TALK });
        yield* until(
          app,
          () =>
            itemIn(app, 'talk')?.unsaved?.change._tag === 'Move' &&
            itemIn(app, 'talk')?.next === true,
        );
      }),
    ));

  it('shows what it kept when opened again offline', () =>
    live(
      Effect.gen(function* () {
        const store = MemoryStore.make();
        yield* Effect.scoped(
          Effect.gen(function* () {
            const { app } = yield* openedWith({ store });
            yield* four(app);
          }),
        );
        const { app } = yield* openedWith({ store, offline: true });
        yield* four(app);
        yield* until(app, () => itemsIn(app).every(({ online }) => !online));
      }),
    ));
});
