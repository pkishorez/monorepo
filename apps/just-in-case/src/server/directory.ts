import type * as cf from '@cloudflare/workers-types';
import { DurableObject } from 'cloudflare:workers';
import { Clock, Effect, Layer, Scope } from 'effect';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeDurableObjectSQLite } from '@kestack/std-toolkit/db/sqlite/durable-object';
import {
  directoryRecords,
  vaultTable,
  type Answering,
  type Connection,
  type Inviter,
  type Listed,
} from './db/index.ts';

/*
 * The one Directory: who every author is to the rest of the world, found
 * by name. It gives each author a handle the first time they use the app
 * and finds the author a handle names, so the Worker knows whose Durable
 * Object to ask for a public page. It keeps every invite between two
 * people, from an author to an email, what it offers and how it was
 * answered, so the Worker knows whose letters someone may read and whose
 * location they may see.
 */

export const DIRECTORY = 'directory';

const build = (ctx: cf.DurableObjectState) =>
  Effect.gen(function* () {
    const scope = yield* Scope.make();
    const bound = SQLite.bind(vaultTable, {
      database: makeDurableObjectSQLite({ storage: ctx.storage }),
      tableName: DIRECTORY,
      mode: 'persistent',
    });
    yield* bound.setup;
    const table = yield* Layer.buildWithScope(bound.layer, scope);
    return yield* directoryRecords({ table, now: Clock.currentTimeMillis });
  });

export class Directory extends DurableObject {
  private readonly ready: Promise<Effect.Success<ReturnType<typeof build>>>;

  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env as never);
    const state = ctx as unknown as cf.DurableObjectState;
    this.ready = ctx.blockConcurrencyWhile(() =>
      Effect.runPromise(build(state)),
    );
  }

  /** The handle `account` is known by, given on its first visit. */
  async claim(listed: Listed): Promise<string> {
    const { claim } = await this.ready;
    return Effect.runPromise(claim(listed));
  }

  /** The account `handle` names, or null when none does. */
  async find(handle: string): Promise<string | null> {
    const { find } = await this.ready;
    return Effect.runPromise(find(handle));
  }

  /** Invites each of `emails` the inviter has not invited before. */
  async invite(inviter: Inviter, emails: ReadonlyArray<string>): Promise<void> {
    const { invite } = await this.ready;
    return Effect.runPromise(invite(inviter, emails));
  }

  /** Shares the inviter's location with `email`, or stops, inviting them when they were not. */
  async share(
    inviter: Inviter,
    email: string,
    location: boolean,
  ): Promise<void> {
    const { share } = await this.ready;
    return Effect.runPromise(share(inviter, email, location));
  }

  /** Every invite `account` made that shares their location. */
  async sharingOf(account: string): Promise<ReadonlyArray<Connection>> {
    const { sharingOf } = await this.ready;
    return Effect.runPromise(sharingOf(account));
  }

  /** Every invite made to `email`, however it was answered. */
  async connectionsOf(email: string): Promise<ReadonlyArray<Connection>> {
    const { connectionsOf } = await this.ready;
    return Effect.runPromise(connectionsOf(email));
  }

  /** Accepts or declines the invite `from` made to `email`. */
  async answer(answering: Answering): Promise<void> {
    const { answer } = await this.ready;
    return Effect.runPromise(answer(answering));
  }
}
