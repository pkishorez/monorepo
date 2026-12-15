import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { View } from '@kestack/kabuki/react';
import { allStories, oneStories } from '@kestack/connect-plugin-ui/testing';
import { Plugin } from '../ui.ts';
import { BooksPlugin } from './books.ts';
import { Books, Library, Shelf, worldOf } from './books-page.ts';

const one = Plugin.ui(
  BooksPlugin,
  View.make(Shelf, () => null),
  { shows: 'one', collections: [Books] },
).Page.actor;

const all = Plugin.ui(
  BooksPlugin,
  View.make(Library, () => null),
  { shows: 'all', collections: [Books] },
).Page.actor;

describe.each([
  ['one Computer at a time', one, worldOf(oneStories(one))],
  ['every Computer together', all, worldOf(allStories(all))],
] as const)('the page of an app that shows %s', (_, Page, world) => {
  for (const { id } of Story.list(world.stories))
    it(id, { timeout: 20_000 }, async () => {
      const report = await Effect.runPromise(
        Effect.scoped(
          Effect.flatMap(Story.headless(Page, world), (stage) =>
            Story.play(stage, id, { timeout: 5_000 }),
          ),
        ),
      );
      expect(report.failure).toBeNull();
    });
});
