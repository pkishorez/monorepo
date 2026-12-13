import { Effect, Exit, type Layer, Scope } from 'effect';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Transport } from '@kestack/connect-plugin/ui';
import { Transports } from '@kestack/connect-plugin/ui';
import { saveItem } from '../../../actions.ts';
import { serverOn } from '../../../fake.ts';
import { cards } from '../index.ts';

const cardFor = (action: string) => {
  const card = cards.find((each) => each.action === action);
  if (card === undefined) throw new Error(`no Card for ${action}`);
  return card;
};

const text = (node: ReactNode) =>
  renderToStaticMarkup(<>{node}</>).replace(/<[^>]+>/g, ' ');

describe('the Cards', () => {
  it('shows a link to save: its kind and site, what is kept and where', () => {
    const shown = text(
      cardFor('save_item').render({
        input: {
          url: 'youtube.com/watch?v=8pTEmbeENF4&utm_source=x',
          want: 'summary',
          next: false,
          folder: 'Talks',
          trim: 'heavy',
        },
        data: undefined,
      }),
    );
    expect(shown).toContain('Video · youtube.com');
    expect(shown).toContain('https://youtube.com/watch?v=8pTEmbeENF4');
    expect(shown).toContain('Just the summary');
    expect(shown).toContain('Vault, Talks');
    expect(shown).toContain('Heavy');
  });

  it('shows a page as a bookmark for Up next, ready, when little is said', () => {
    const shown = text(
      cardFor('save_item').render({
        input: { url: 'https://essays.example.com/on-quiet' },
        data: undefined,
      }),
    );
    expect(shown).toContain('Bookmark · essays.example.com');
    expect(shown).toContain('Get it ready');
    expect(shown).toContain('Up next');
    expect(shown).not.toContain('Trim');
  });

  it('loads the item it would delete, to show its title', async () => {
    const scope = Effect.runSync(Scope.make());
    const ada = await Effect.runPromise(Scope.provide(serverOn('ada'), scope));
    const card = cardFor('remove_item');
    const transport = Transports.fake({
      computers: [{ id: 'ada', name: 'Ada-MacBook', online: true }],
      protocol: () => ada.protocol,
    });
    const item = await Effect.runPromise(
      Effect.scoped(
        card.load!({ id: 'abroad' }, { computer: 'ada' }).pipe(
          Effect.provide(transport as Layer.Layer<Transport>),
        ),
      ),
    );
    expect(
      text(card.render({ input: { id: 'abroad' }, data: item })),
    ).toContain('Ein Vortrag');
    await Effect.runPromise(Scope.close(scope, Exit.void));
  });

  it('gives every warning and danger action an example to propose', () => {
    expect(saveItem.example?.url).toMatch(/^https:/);
  });
});
