import { Effect, SubscriptionRef } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import type { Entry } from '../actions.ts';
import { explainerTable } from './db/index.ts';
const { journal } = explainerTable.entities;
const list = 'journal';
export const history = Effect.gen(function* () {
  const rows: Entry[] = [];
  let after: Entity<Entry & { list: string }> | undefined;
  while (true) {
    const page = yield* journal.query(
      'primary',
      { pk: { list }, '>=': null },
      after ? { after } : {},
    );
    for (const item of page.items)
      if (!item.meta._d) {
        const { list: _, ...entry } = item.value;
        rows.push(entry);
      }
    if (!page.hasMore) break;
    after = page.items.at(-1);
  }
  return yield* SubscriptionRef.make<readonly Entry[]>(
    rows.sort((a, b) => a.at - b.at),
  );
}).pipe(Effect.orDie);
export const record = (
  ref: SubscriptionRef.SubscriptionRef<readonly Entry[]>,
  entry: Entry,
) =>
  SubscriptionRef.updateEffect(ref, (rows) =>
    Effect.gen(function* () {
      const old = rows.find((row) => row.id === entry.id);
      if (old)
        yield* journal.getAndUpdate(
          { list, id: entry.id },
          { detail: entry.detail, at: entry.at, title: entry.title },
        );
      else yield* journal.insert({ list, ...entry });
      return [
        ...(old ? rows.filter((row) => row.id !== entry.id) : rows),
        entry,
      ];
    }).pipe(Effect.orDie),
  ).pipe(Effect.as(entry));
export const clean = (value: unknown) =>
  JSON.stringify(value, (key, x) =>
    x &&
    typeof x === 'object' &&
    /^(reasoning|thinking|redacted_thinking|reasoning_delta|thinking_delta)$/i.test(
      String(x.type ?? x.channel ?? ''),
    )
      ? '[private]'
      : /^(authorization|cookie|env|token|api[_-]?key|password|secret|reasoning|thinking|encrypted_content)$/i.test(
            key,
          )
        ? '[redacted]'
        : x,
  ).replace(/sk-[\w-]{10,}|Bearer [\w.-]+/gi, '[redacted]');
