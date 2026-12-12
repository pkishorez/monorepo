import { Effect } from 'effect';
import {
  type ListedStory,
  type Report,
  StoryRefused,
} from '../../../rpc/session/contract/index.ts';
import type { NameOf } from './names.ts';

const NOT_PLAYED = 'not played';

const partOf = ({ id, parent }: ListedStory) =>
  parent === null ? id : id.slice(parent.length + 1);

export const storiesText = (listed: ReadonlyArray<ListedStory>) =>
  listed.length === 0
    ? 'no Stories: the app runs no FakeWorld, or its FakeWorld was given none'
    : [
        `${listed.length} ${listed.length === 1 ? 'Story' : 'Stories'}, each its last id part and name; kabuki_play takes the part, or the whole id when two share it`,
        ...listed.map(
          (one) => `${'  '.repeat(one.depth)}${partOf(one)}  ${one.name}`,
        ),
      ].join('\n');

export const storyOf = (listed: ReadonlyArray<ListedStory>, given: string) => {
  const exact = listed.find(({ id }) => id === given);
  if (exact) return Effect.succeed(exact);
  const ending = listed.filter(({ id }) => id.endsWith(`/${given}`));
  if (ending.length === 1) return Effect.succeed(ending[0]!);
  return Effect.fail(
    new StoryRefused({
      id: given,
      reason:
        listed.length === 0
          ? 'This app has no Stories'
          : ending.length === 0
            ? `No Story has the id ${given}: kabuki_stories lists them`
            : `${ending.length} Stories end with ${given}: give the whole id, one of ${ending.map(({ id }) => id).join(', ')}`,
    }),
  );
};

const stepLine = ({
  label,
  ok,
  reason,
}: Report['stories'][number]['steps'][number]) =>
  ok
    ? `  ✓ ${label}`
    : reason === NOT_PLAYED
      ? `  · ${label} (not played)`
      : `  ✗ ${label}: ${reason ?? 'failed'}`;

const EXPECT = {
  held: ' · expect held',
  failed: ' · expect failed',
  none: '',
  skipped: '',
} as const;

export const reportText = (report: Report, name: NameOf, after: string) => {
  const { failure } = report;
  const failedAt =
    failure === null
      ? report.stories.length
      : report.stories.findIndex(({ id }) => id === failure.story);
  const mark = (at: number) =>
    at < failedAt ? '✓' : at === failedAt ? '✗' : '·';
  return [
    `${report.ok ? '✓ played' : '✗ failed'} ${report.id} · ${after}`,
    ...report.stories.flatMap((story, at) => [
      `${mark(at)} ${story.name}${at > failedAt ? ' (not reached)' : EXPECT[story.expect]}`,
      ...story.steps.map(stepLine),
    ]),
    ...(failure === null
      ? []
      : [
          `failed: ${failure.reason}${failure.address === null ? '' : ` (at ${name(failure.address)})`}`,
        ]),
  ].join('\n');
};
