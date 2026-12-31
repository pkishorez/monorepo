import { Effect } from 'effect';
import { Flow } from '@kestack/kabuki/fake';
import {
  FlowRefused,
  type FlowReport,
  type ListedFlows,
} from '../../../../rpc/session/contract/index.ts';
import { endingWith } from './ids.ts';

const lengthOf = (count: number) => (count === 1 ? '1 flow' : `${count} flows`);

export const flowsText = (listed: ListedFlows) =>
  listed.flows.length === 0
    ? 'no flows: the app runs no FakeWorld, or its FakeWorld was given none'
    : [
        `${lengthOf(Flow.under(listed, null).length)}; kabuki_play_flow takes the id of one or of a group`,
        ...listed.flows.map(
          ({ id, name, depth }) => `${'  '.repeat(depth)}${id}  ${name}`,
        ),
      ].join('\n');

export const nextText = (listed: ListedFlows, story: ReadonlyArray<string>) => {
  const next = Flow.following(listed, story);
  return next.length === 0
    ? 'nothing may come next: a step of the story is not known, or it ends here'
    : next
        .map((one) =>
          [
            `${one.id}  ${one.name}`,
            ...('about' in one && one.about !== null
              ? [`  (${one.about})`]
              : []),
            ...one.do.map((act) => `  ${act}`),
          ].join('\n'),
        )
        .join('\n');
};

export const flowsNamed = (listed: ListedFlows, given: string | undefined) => {
  const found = given === undefined ? [] : endingWith(listed.flows, given);
  if (given !== undefined && found.length !== 1)
    return Effect.fail(
      new FlowRefused({
        reason:
          found.length === 0
            ? `No flow has the id ${given}: kabuki_flows lists them`
            : `${found.length} flows end with ${given}: give the whole id, one of ${found.map(({ id }) => id).join(', ')}`,
      }),
    );
  const ids = Flow.under(listed, found[0]?.id ?? null);
  return ids.length === 0
    ? Effect.fail(new FlowRefused({ reason: 'This app has no flows' }))
    : Effect.succeed(
        ids.map((id) => listed.flows.find((one) => one.id === id)!),
      );
};

export const playedText = ({ ok, steps, failure }: FlowReport) =>
  [
    ok ? '✓ played' : '✗ failed',
    ...steps.map(({ id, from, to }, at) => {
      if (from === null) return `  · ${id} (not reached)`;
      const took = to === null ? '' : ` · ${from} s to ${to} s`;
      return failure?.step === at
        ? `  ✗ ${id}: ${failure.reason}`
        : `  ✓ ${id}${took}`;
    }),
  ].join('\n');

export const allPlayedText = (
  played: ReadonlyArray<{ readonly id: string; readonly report: FlowReport }>,
) =>
  [
    `${played.filter(({ report }) => report.ok).length} of ${lengthOf(played.length)} passed`,
    ...played.map(({ id, report: { failure, steps } }) =>
      failure === null
        ? `✓ ${id}`
        : `✗ ${id}: at “${steps[failure.step]?.name}”: ${failure.reason}`,
    ),
  ].join('\n');
