import { Effect } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { feedback } from '@kestack/web-platform/ui/foundations';
import { ChatGroup } from '../../../../../replica/index.ts';
import { chatsSeen } from '../../shared/index.ts';
import type { AssistantShape } from './shape.ts';

type Self = SelfOf<typeof AssistantShape>;

export const ask = () => Effect.sync(() => feedback('ask'));

export const forgetChats = (self: Self) =>
  Effect.gen(function* () {
    const { props, data } = yield* self.get;
    yield* ChatGroup.effect.keep(
      { account: props.account.id, computer: props.computer.computerId },
      chatsSeen({ data }).map(({ chatId }) => chatId),
    );
  }).pipe(Effect.ignoreCause({ log: true }));
