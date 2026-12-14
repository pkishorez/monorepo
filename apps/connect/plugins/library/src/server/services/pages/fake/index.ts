import { Effect, Layer } from 'effect';
import { PageAway, Pages } from '../contract/index.ts';

const PAGES: Readonly<
  Record<string, { readonly title: string; readonly about: string }>
> = {
  'https://example.com/post': {
    title: 'A post worth reading',
    about: 'Why links are worth keeping.',
  },
};

const PICTURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

const PAGE_BLOCKS = [
  { kind: 'heading', text: 'Keep the link' },
  { kind: 'text', text: 'A link kept is a link found again. '.repeat(20) },
  { kind: 'item', text: 'Read it later.' },
] as const;

export const fakePages = (state: PagesKnobs): Layer.Layer<Pages> =>
  Layer.succeed(Pages, {
    picture: () =>
      state.pages !== null
        ? Effect.fail(new PageAway({ why: state.pages }))
        : Effect.succeed({ bytes: PICTURE, type: 'image/png' }),
    read: (url) =>
      state.pages !== null
        ? Effect.fail(new PageAway({ why: state.pages }))
        : Effect.succeed({
            title: PAGES[url]?.title ?? null,
            about: PAGES[url]?.about ?? null,
            picture: null,
            framed: true,
            why: null,
            blocks: PAGE_BLOCKS,
          }),
  });

export interface PagesKnobs {
  readonly pages: string | null;
}
