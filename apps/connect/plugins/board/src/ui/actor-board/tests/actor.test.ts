import { Effect, Layer, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import type { AnyPluginServer } from '@kestack/connect-plugin';
import { Host, instanceApi } from '@kestack/connect-plugin/ui';
import { inTab } from '@kestack/connect-plugin/tab';
import { found, handle, mount, run } from '@kestack/connect-plugin/testing';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import { BoardPlugin } from '@kestack/connect-plugin-board/api';
import boardServer from '../../../server/index.ts';
import { Board, BoardShape } from '../index.ts';

const board = { name: 'board', page: BoardShape, live: Board };

const titlesOf = (cards: ReadonlyArray<{ column: string; title: string }>) =>
  cards.map(({ column, title }) => `${column}:${title}`);

const open = (sure = true) =>
  Effect.gen(function* () {
    const protocol = yield* inTab(boardServer as unknown as AnyPluginServer, {
      database: 'board-ui-test',
      table: (source) => Memory.bind(source).layer,
    }).pipe(Effect.orDie);
    const toasts: Array<string> = [];
    const host = Layer.succeed(
      Host,
      Host.of({
        state: Stream.concat(
          Stream.make({
            path: '/',
            theme: 'light' as const,
            palette: 'light' as const,
            title: 'Board',
            computer: { id: 'ada', name: 'Ada-MacBook' },
          }),
          Stream.never,
        ),
        toast: (text) => Effect.sync(() => void toasts.push(text)),
        confirm: () => Effect.succeed(sure),
        copy: () => Effect.void,
        open: () => Effect.void,
      }),
    );
    const mounted = yield* mount(board, {
      layer: Layer.mergeAll(
        instanceApi(BoardPlugin, protocol),
        host,
        MemoryStore.make(),
      ),
    });
    mounted.go();
    const root = yield* handle(() => mounted.page());
    yield* root.until(({ model }: any) => model.cards !== null);
    const column = (name: string) =>
      handle(() =>
        mounted
          .page()
          ?.children.column.find(({ key }: { key: string }) => key === name),
      );
    const card = (name: string, title: string) =>
      Effect.flatMap(column(name), (at) =>
        handle(() =>
          at.children.card.find(
            ({ props }: { props: { title: string } }) => props.title === title,
          ),
        ),
      );
    const added = (name: string, title: string) =>
      Effect.gen(function* () {
        const at = yield* column(name);
        at.send({ _tag: 'Drafted', text: title });
        at.send({ _tag: 'AddAsked' });
        return yield* card(name, title);
      });
    const shown = (...titles: ReadonlyArray<string>) =>
      root.until(
        ({ model }: any) =>
          model.moving === null &&
          JSON.stringify(titlesOf(model.cards)) === JSON.stringify(titles),
      );
    return { root, column, card, added, shown, toasts };
  });

describe('the board', () => {
  it('names the Computer it is on, and adds cards at the end of a column', () =>
    run(
      Effect.gen(function* () {
        const { root, added, shown } = yield* open();
        yield* root.until(({ model }: any) => model.computer === 'Ada-MacBook');
        yield* added('todo', 'Write');
        yield* added('todo', 'Ship');
        yield* added('done', 'Plan');
        yield* shown('todo:Write', 'todo:Ship', 'done:Plan');
      }),
    ));

  it('moves a card with its arrows, and drags one above another', () =>
    run(
      Effect.gen(function* () {
        const { root, column, card, added, shown } = yield* open();
        yield* added('todo', 'A');
        const b = yield* added('todo', 'B');
        b.send({ _tag: 'MoveAsked', column: 'doing' });
        yield* shown('todo:A', 'doing:B');

        const a = yield* card('todo', 'A');
        const doing = yield* column('doing');
        const above = doing.children.card[0].key;
        a.send({ _tag: 'DragStarted' });
        yield* root.until(({ model }: any) => model.dragging === a.key);
        doing.send({ _tag: 'DraggedOver', before: above });
        yield* doing.until(
          ({ props }: any) => props.showsDrop && props.dropBefore === above,
        );
        doing.send({ _tag: 'Dropped', before: above });
        yield* shown('doing:A', 'doing:B');
        expect(root.model.dragging).toBeNull();
      }),
    ));

  it('renames a card in place', () =>
    run(
      Effect.gen(function* () {
        const { added, card, root, shown } = yield* open();
        const plan = yield* added('todo', 'Plan');
        plan.send({ _tag: 'EditStarted' });
        plan.send({ _tag: 'Drafted', title: '  Plan it ' });
        plan.send({ _tag: 'EditSaved' });
        yield* shown('todo:Plan it');
        yield* root.until(
          ({ model }: any) => Object.keys(model.renaming).length === 0,
        );
        const renamed = yield* card('todo', 'Plan it');
        expect(renamed.model).toMatchObject({ editing: false });
      }),
    ));

  it('keeps a rename when the card moves straight after it', () =>
    run(
      Effect.gen(function* () {
        const { added, root, shown } = yield* open();
        const plan = yield* added('todo', 'Plan');
        plan.send({ _tag: 'EditStarted' });
        plan.send({ _tag: 'Drafted', title: 'Ship' });
        plan.send({ _tag: 'EditSaved' });
        plan.send({ _tag: 'MoveAsked', column: 'doing' });
        yield* shown('doing:Ship');
        yield* root.until(
          ({ model }: any) =>
            Object.keys(model.renaming).length === 0 && model.moving === null,
        );
        yield* shown('doing:Ship');
      }),
    ));

  it('deletes a card only once the App confirms it', () =>
    Promise.all([
      run(
        Effect.gen(function* () {
          const { added, shown } = yield* open(false);
          const kept = yield* added('todo', 'Kept');
          kept.send({ _tag: 'RemoveAsked' });
          yield* Effect.sleep('50 millis');
          yield* shown('todo:Kept');
        }),
      ),
      run(
        Effect.gen(function* () {
          const { added, root } = yield* open();
          const gone = yield* added('todo', 'Gone');
          gone.send({ _tag: 'RemoveAsked' });
          yield* root.until(({ model }: any) => model.cards.length === 0);
        }),
      ),
    ]));

  it('says so when a card it moves is gone', () =>
    run(
      Effect.gen(function* () {
        const { root, toasts } = yield* open();
        root.send({
          _tag: 'Watched',
          cards: [
            {
              id: 'nobody',
              title: 'Ghost',
              column: 'todo',
              rank: 1,
              createdAt: 0,
              updatedAt: 0,
            },
          ],
        });
        root.send({
          _tag: 'MoveAsked',
          id: 'nobody',
          column: 'done',
          before: null,
        });
        yield* found(() => (toasts.length > 0 ? toasts : null));
        expect(toasts).toEqual([
          'That card is gone: it was deleted, maybe on another device.',
        ]);
      }),
    ));
});
