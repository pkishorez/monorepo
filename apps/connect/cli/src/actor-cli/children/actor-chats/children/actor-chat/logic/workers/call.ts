import { Clock, Effect } from 'effect';
import type { InstanceOf, SelfOf } from '@kestack/kabuki/types';
import { Target } from '../../../../../../../services/target/contract/index.js';
import type { ChatShape } from '../shared/index.js';
import { refused, resultOf } from './gate.js';
import { atOf, reported } from './reach.js';

type CallingSelf = SelfOf<typeof ChatShape, 'Calling'>;

const kept =
  (id: string) =>
  ({ model }: { readonly model: InstanceOf<typeof ChatShape>['model'] }) =>
    model.approvals.some((each) => each.id === id && each.calledAt !== null) &&
    !model.unkept.some(
      (each) => each._tag === 'Approval' && each.approval.id === id,
    );

export const call = (self: CallingSelf) =>
  Effect.gen(function* () {
    const target = yield* Target;
    const { model } = yield* self.get;
    const at = yield* atOf(self);
    const now = Clock.currentTimeMillis;
    if (at.local === null && at.credential === null)
      return yield* self.send({ _tag: 'CallsAway', at: yield* now });
    const owed = model.approvals.filter(
      (each) => each.state === 'approved' && each.calledAt === null,
    );
    for (const approval of owed) {
      yield* self.send({
        _tag: 'CallStarted',
        approval: approval.id,
        at: yield* now,
      });
      yield* self.until(kept(approval.id));
      const called = yield* target
        .call(
          yield* atOf(self),
          approval.tool,
          JSON.parse(approval.input) as Record<string, unknown>,
        )
        .pipe(Effect.catch(({ why }) => Effect.succeed(refused(why))));
      yield* self.send({
        _tag: 'CallMade',
        approval: approval.id,
        result: resultOf(called),
        failed: called.isError === true,
        at: yield* now,
      });
    }
    yield* self.send({ _tag: 'CallsMade', at: yield* now });
  }).pipe(
    reported((why, at) =>
      Effect.andThen(
        self.send({
          _tag: 'Noted',
          text: `The approved call failed: ${why}`,
          at,
        }),
        self.send({ _tag: 'CallsAway', at }),
      ),
    ),
  );
