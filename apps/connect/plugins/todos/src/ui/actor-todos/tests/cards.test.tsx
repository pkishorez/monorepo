import { Effect, Exit, type Layer, Scope } from 'effect';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { Plugin as ServerPlugin } from '@kestack/connect-plugin/server';
import { type Transport, Transports } from '@kestack/connect-plugin/ui';
import { TodosPlugin } from '../../../plugin.ts';
import server from '../../../server/index.ts';
import { cards } from '../index.ts';

let scope = Effect.runSync(Scope.make());

afterEach(async () => {
  await Effect.runPromise(Scope.close(scope, Exit.void));
  scope = Effect.runSync(Scope.make());
});

const cardFor = (action: string) => {
  const card = cards.find((each) => each.action === action);
  if (card === undefined) throw new Error(`no Card for ${action}`);
  return card;
};

const text = (node: ReactNode) =>
  renderToStaticMarkup(<>{node}</>)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');

const onAda = async () => {
  const ada = await Effect.runPromise(
    Scope.provide(
      ServerPlugin.test(TodosPlugin, server, { computer: 'ada' }),
      scope,
    ),
  );
  const transport = Transports.fake({
    computers: [{ id: 'ada', name: 'Ada-MacBook', online: true }],
    protocol: () => ada.protocol,
  }) as Layer.Layer<Transport>;
  const loaded = (action: string, input: unknown) =>
    Effect.runPromise(
      Effect.scoped(
        cardFor(action).load!(input, { computer: 'ada' }).pipe(
          Effect.provide(transport),
        ),
      ),
    );
  return { ada, loaded };
};

describe('the Cards', () => {
  it('shows the to-do it would remove, by its title', async () => {
    const { ada, loaded } = await onAda();
    const milk = await Effect.runPromise(
      ada.client.add_todo({ title: 'Buy milk' }),
    );
    const data = await loaded('remove_todo', { id: milk.id });
    const shown = text(
      cardFor('remove_todo').render({ input: { id: milk.id }, data }),
    );
    expect(shown).toContain('Buy milk');
    expect(shown).toContain('Not done');
  });

  it('says so when the to-do is gone already', async () => {
    const { loaded } = await onAda();
    const data = await loaded('remove_todo', { id: 'gone' });
    expect(
      text(cardFor('remove_todo').render({ input: { id: 'gone' }, data })),
    ).toContain('no longer on the list');
  });

  it('lists every done to-do that clearing would remove', async () => {
    const { ada, loaded } = await onAda();
    const milk = await Effect.runPromise(
      ada.client.add_todo({ title: 'Buy milk' }),
    );
    await Effect.runPromise(ada.client.add_todo({ title: 'Call the bank' }));
    await Effect.runPromise(ada.client.set_done({ id: milk.id, done: true }));
    const data = await loaded('clear_done', undefined);
    const shown = text(
      cardFor('clear_done').render({ input: undefined, data }),
    );
    expect(shown).toContain('Buy milk');
    expect(shown).not.toContain('Call the bank');
  });
});
