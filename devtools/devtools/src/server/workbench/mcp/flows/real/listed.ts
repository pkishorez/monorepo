import { Effect } from 'effect';
import { Flow } from '@kestack/kabuki/fake';
import type {
  FlowReport,
  ListedFlows,
  NotedFlows,
} from '@kestack/devtools-kabuki/devtools';
import { InstanceRefused } from '../../../rpc/workbench/contract/index.js';
import type { FlowSize } from '../../../services/flow-pages/contract/index.js';

type ListedFlow = ListedFlows['flows'][number];

export type PlayedAt = Readonly<Record<FlowSize, FlowReport>>;

export const SIZES: ReadonlyArray<FlowSize> = ['phone', 'desktop'];

export const counted = (count: number) =>
  count === 1 ? '1 flow' : `${count} flows`;

const refused = (message: string) => new InstanceRefused({ message });

const endingWith = (listed: ReadonlyArray<ListedFlow>, given: string) => {
  const exact = listed.find(({ id }) => id === given);
  return exact ? [exact] : listed.filter(({ id }) => id.endsWith(`/${given}`));
};

export const flowsNamed = (
  listed: ListedFlows,
  given: ReadonlyArray<string>,
): Effect.Effect<ReadonlyArray<ListedFlow>, InstanceRefused> =>
  Effect.map(
    Effect.forEach(given, (name) => {
      const found = endingWith(listed.flows, name);
      const [only] = found;
      if (only === undefined)
        return refused(
          `No flow or group has the id ${name}: flows_list has them.`,
        );
      return found.length > 1
        ? refused(
            `${found.length} flows end with ${name}: give the whole id, one of ${found.map(({ id }) => id).join(', ')}.`,
          )
        : Effect.succeed(Flow.under(listed, only.id));
    }),
    (ids) => {
      const wanted = new Set(ids.flat());
      return listed.flows.filter(({ id }) => wanted.has(id));
    },
  );

export const flowsText = (
  listed: ListedFlows,
  { flagged, tested }: NotedFlows,
) => {
  const isFlagged = new Set(flagged?.flows);
  const mark = (id: string) =>
    !(id in tested) ? '' : tested[id] === null ? '  ✓' : '  ✗';
  const line = ({ id, name, states }: ListedFlow) =>
    `${id}  ${name}${states === undefined ? '' : `  (component states: ${states.map((state) => state.name).join(', ')})`}${mark(id)}`;
  const changed = listed.flows.filter(({ id }) => isFlagged.has(id));
  return [
    `${counted(Flow.under(listed, null).length)}. An id is of one flow, or of a group for all in it.`,
    ...(changed.length === 0
      ? []
      : ['', 'Flagged as changed:', ...changed.map((one) => `  ${line(one)}`)]),
    '',
    'All:',
    ...listed.flows.map((one) => `${'  '.repeat(one.depth + 1)}${line(one)}`),
  ].join('\n');
};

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

const whyIn = ({ failure, steps }: FlowReport) =>
  failure === null
    ? null
    : `at “${steps[failure.step]?.name}”: ${failure.reason}`;

export const problemAt = (played: PlayedAt) =>
  SIZES.flatMap((size) => {
    const why = whyIn(played[size]);
    return why === null ? [] : [`on a ${size}, ${why}`];
  }).join('; ') || null;

export const testedText = (
  tested: ReadonlyArray<{ readonly id: string; readonly why: string | null }>,
) =>
  [
    `${tested.filter(({ why }) => why === null).length} of ${counted(tested.length)} passed, on a phone and on a desktop`,
    ...tested
      .toSorted((a, b) => Number(a.why === null) - Number(b.why === null))
      .map(({ id, why }) => (why === null ? `✓ ${id}` : `✗ ${id}: ${why}`)),
  ].join('\n');
