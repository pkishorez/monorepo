import { Effect } from 'effect';
import type { InitialQueryBuilder } from '@tanstack/db';
import { ReplicaError } from '@kestack/std-toolkit/replica';
import { BotReplica } from '../../../logic/shared/index.ts';
import type { ChatsProps } from './shared/index.ts';

type BotInstance = Effect.Success<ReturnType<typeof BotReplica.get>>;

const sessionsOf = (q: InitialQueryBuilder, bot: BotInstance, at: number) => {
  const alias = `session${at}` as 'session';
  return q
    .from({ [alias]: bot.sessions } as { session: BotInstance['sessions'] })
    .select((row) => ({ ...row[alias], computer: bot.key }));
};

export const opened = ({ props }: { readonly props: ChatsProps }) => {
  const [first, ...others] = props.computers;
  if (first === undefined)
    return Effect.fail(new ReplicaError({ message: 'No Computer runs bot' }));
  return Effect.all({
    first: BotReplica.get(first),
    ...Object.fromEntries(
      others.map((id, at) => [`other${at}`, BotReplica.get(id)] as const),
    ),
  });
};

export const everySession =
  (
    _: unknown,
    {
      first,
      ...others
    }: { readonly first: BotInstance; readonly [other: string]: BotInstance },
  ) =>
  (q: InitialQueryBuilder) =>
    q.unionAll(
      sessionsOf(q, first, 0),
      ...Object.values(others).map((bot, at) => sessionsOf(q, bot, at + 1)),
    );
