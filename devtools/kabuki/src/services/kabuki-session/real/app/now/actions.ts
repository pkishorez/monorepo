import { Schema, SchemaAST } from 'effect';
import type { Path, Runtime } from '@kestack/kabuki';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import type {
  Action,
  AtAsked,
} from '../../../../../server/rpc/session/contract/index.ts';
import { blueprintAt, messagesOf } from '../shapes/encode.ts';
import { following } from './follow.ts';
import { payloadOf } from '../shapes/shape.ts';

export const actionsAt = (
  runtime: Runtime,
  address: string,
): ReadonlyArray<Action> => {
  const live = runtime.at(address as Path);
  const print = blueprintAt(runtime.actor.blueprint, address);
  if (!live || !print) return [];
  const taken = { ...print.top.on, ...print.state[live._tag]?.on };

  const changes = (tag: string, schema: Schema.Top) => {
    try {
      const message = Schema.decodeUnknownSync(
        schema as Schema.Codec<unknown, unknown>,
      )({ _tag: tag });
      return live.try(message as never)._tag === 'Changes';
    } catch {
      return false;
    }
  };

  return [...messagesOf(print)].flatMap(([tag, schema]) => {
    const description = SchemaAST.resolveDescription(schema.ast);
    if (description === undefined) return [];
    const title = SchemaAST.resolveTitle(schema.ast);
    const payload = payloadOf(schema);
    const bare = payload.kind === 'struct' && payload.fields.length === 0;
    const states = Object.entries(print.state).flatMap(([state, level]) =>
      tag in level.on ? [state] : [],
    );
    return [
      {
        tag,
        ...(title === undefined ? {} : { title }),
        description,
        payload,
        can: tag in taken && (!bare || changes(tag, schema)),
        ...(tag in print.top.on ? {} : { states }),
      },
    ];
  });
};

export const actionsOf = (app: AppRuntime, { address }: AtAsked) =>
  following(app, () =>
    app.runtime ? actionsAt(app.runtime, address) : undefined,
  );
