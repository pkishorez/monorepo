import { Effect, Layer } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import type { Entry } from '../../../../actions.ts';
import { explainerTable } from '../../../../tables.ts';
import { Journal, JournalFailed } from '../contract/index.ts';

const list = 'journal';

export const journal = Layer.effect(
  Journal,
  Effect.map(
    Effect.context<
      Effect.Services<ReturnType<typeof explainerTable.entities.journal.insert>>
    >(),
    (context) => {
      const { journal: rows } = explainerTable.entities;
      const load = Effect.gen(function* () {
        const found: Entry[] = [];
        let after: Entity<Entry & { list: string }> | undefined;
        while (true) {
          const page = yield* rows.query(
            'primary',
            { pk: { list }, '>=': null },
            after ? { after } : {},
          );
          for (const item of page.items)
            if (!item.meta._d) {
              const { list: _, ...entry } = item.value;
              found.push(entry);
            }
          if (!page.hasMore) break;
          after = page.items.at(-1);
        }
        return found.sort((a, b) => a.at - b.at);
      }).pipe(Effect.orDie, Effect.provideContext(context));
      return Journal.of({
        load,
        save: (entry, write) =>
          (write === 'insert'
            ? Effect.asVoid(rows.insert({ list, ...entry }))
            : Effect.asVoid(
                rows.getAndUpdate(
                  { list, id: entry.id },
                  { detail: entry.detail, at: entry.at, title: entry.title },
                ),
              )
          ).pipe(
            Effect.mapError(
              (error) =>
                new JournalFailed({
                  why: `A journal entry could not be kept: ${error instanceof Error ? error.message : String(error)}`,
                }),
            ),
            Effect.provideContext(context),
          ),
      });
    },
  ),
);
