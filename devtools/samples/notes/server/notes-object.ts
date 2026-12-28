import * as Cloudflare from '@alchemy.run/cloudflare';
import { Config, Effect, Layer } from 'effect';
import { Guard } from '@kestack/auth-toolkit/server';
import { serve } from '@kestack/auth-toolkit/server/mcp';
import type { StdTableService } from '@kestack/std-toolkit/db';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeDurableObjectSQLite } from '@kestack/std-toolkit/db/sqlite/durable-object';
import { address } from '../../shared/address.ts';
import { answeredBy } from '../../shared/answered-by.ts';
import { Can, MCP_PATH, NotesTools } from '../contract/index.ts';
import { notesTable, read, write } from './notes/index.ts';

const handlers = NotesTools.toLayer(
  Effect.map(Effect.context<StdTableService<'notes'>>(), (table) => ({
    read_notes: () => Effect.provide(read, table),
    write_note: (note) => Effect.provide(write(note), table),
  })),
);

export class NotesObject extends Cloudflare.DurableObject<
  NotesObject,
  Cloudflare.DurableObjectShape
>()('NotesObject') {}

export const notesObjectLayer = NotesObject.make(
  Effect.gen(function* () {
    const state = yield* Cloudflare.DurableObjectState;
    const { url } = yield* address;
    const guard = Guard.make({
      name: 'Notes',
      authWorker: yield* Config.String('AUTH_URL'),
      address: `${url}${MCP_PATH}`,
      callers: { websites: 'none', apps: 'none', thirdParties: Can },
    });

    return Effect.gen(function* () {
      const table = SQLite.bind(notesTable, {
        database: makeDurableObjectSQLite({ storage: state.raw.storage }),
        mode: 'persistent',
      });
      yield* Effect.orDie(table.setup);
      return {
        fetch: answeredBy(
          serve(guard, NotesTools, Layer.provide(handlers, table.layer), {
            version: '1.0.0',
            instructions: 'The notes of the person who allowed you in.',
          }),
        ),
      };
    });
  }).pipe(Effect.orDie),
);
