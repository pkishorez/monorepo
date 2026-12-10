import { describe, expect, it } from '@effect/vitest';
import { Effect, Layer, Schema, Stream } from 'effect';
import { layer as claudeFake } from '../../harness/claude/fake/index.js';
import {
  agent as projector,
  MessageSchema,
  type Message,
  type Part,
} from '../../projection/index.ts';
import { Agent, type Entry } from '../index.ts';
import { layer } from '../shared/index.ts';

const provided = Effect.provide(layer().pipe(Layer.provide(claudeFake())));

const runOf = (prompt: string) =>
  Effect.gen(function* () {
    const service = yield* Agent;
    const entries = yield* service
      .run({ harness: 'claude', cwd: '/tmp/agent-fake', prompt })
      .pipe(
        Stream.tap((entry) =>
          entry.event._tag === 'Requested'
            ? service.respond(entry.session, entry.event.request.id, {
                decision: { choices: ['allow'] },
              })
            : Effect.void,
        ),
        Stream.runCollect,
      );
    return [...entries];
  });

const stored = (entries: ReadonlyArray<Entry>) =>
  entries.map((entry, index) => ({ id: String(index), entry }));

const projectAll = (entries: ReadonlyArray<Entry>) =>
  stored(entries).flatMap((one) => {
    const message = projector.project(one);
    return message === undefined ? [] : [message];
  });

const parts = (messages: ReadonlyArray<Message>): ReadonlyArray<Part> =>
  messages.flatMap((message) => message.parts);

describe('projecting stored entries', () => {
  it.effect('every entry projects alone to a valid Message', () =>
    Effect.gen(function* () {
      const entries = yield* runOf('permission');
      const messages = projectAll(entries);
      expect(messages.length).toBeGreaterThan(0);
      for (const message of messages)
        expect(() =>
          Schema.decodeUnknownSync(MessageSchema)(message),
        ).not.toThrow();
      expect(projectAll(entries)).toEqual(messages);
    }).pipe(provided),
  );

  it.effect('text comes only from Text, and adds up to the answer', () =>
    Effect.gen(function* () {
      const entries = yield* runOf('create');
      const all = parts(projectAll(entries));
      expect(all.some((part) => part.type === 'text')).toBe(false);
      const chunks = all.flatMap((part) =>
        part.type === 'chunk' ? [part] : [],
      );
      const ended = entries.at(-1)?.event;
      expect(chunks.map((chunk) => chunk.text).join('')).toBe(
        ended?._tag === 'Ended' ? ended.text : undefined,
      );
    }).pipe(provided),
  );

  it.effect('the prompt, the question and its answer are projected', () =>
    Effect.gen(function* () {
      const all = parts(projectAll(yield* runOf('permission')));
      const types = all.map((part) => part.type);
      expect(types[0]).toBe('prompt');
      expect(types).toContain('question');
      expect(types).toContain('answered');
      expect(types.at(-1) === 'end' || types.includes('end')).toBe(true);
    }).pipe(provided),
  );

  it('an event this version does not know is shown as unknown', () => {
    const message = projector.project({
      id: 'x',
      entry: {
        harness: 'claude',
        session: 's',
        at: 1,
        event: { _tag: 'FromTheFuture', data: 1 } as { readonly _tag: string },
      },
    });
    expect(message?.parts[0]?.type).toBe('unknown');
  });
});
