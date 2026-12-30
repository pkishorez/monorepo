import { Effect } from 'effect';
import {
  type ListedScene,
  type Report,
  SceneRefused,
} from '../../../../rpc/session/contract/index.ts';
import type { NameOf } from '../words/names.ts';
import { endingWith } from './ids.ts';

const NOT_PLAYED = 'not played';

const partOf = ({ id, parent }: ListedScene) =>
  parent === null ? id : id.slice(parent.length + 1);

export const scenesText = (listed: ReadonlyArray<ListedScene>) =>
  listed.length === 0
    ? 'no Scenes: the app runs no FakeWorld, or its FakeWorld was given none'
    : [
        `${listed.length} ${listed.length === 1 ? 'Scene' : 'Scenes'}, each its last id part and name; kabuki_play takes the part, or the whole id when two share it`,
        ...listed.map(
          (one) => `${'  '.repeat(one.depth)}${partOf(one)}  ${one.name}`,
        ),
      ].join('\n');

export const sceneOf = (listed: ReadonlyArray<ListedScene>, given: string) => {
  const ending = endingWith(listed, given);
  if (ending.length === 1) return Effect.succeed(ending[0]!);
  return Effect.fail(
    new SceneRefused({
      id: given,
      reason:
        listed.length === 0
          ? 'This app has no Scenes'
          : ending.length === 0
            ? `No Scene has the id ${given}: kabuki_scenes lists them`
            : `${ending.length} Scenes end with ${given}: give the whole id, one of ${ending.map(({ id }) => id).join(', ')}`,
    }),
  );
};

const stepLine = ({
  label,
  ok,
  reason,
}: Report['scenes'][number]['steps'][number]) =>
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

export const reportsText = (
  listed: ReadonlyArray<ListedScene>,
  reports: ReadonlyArray<Report>,
) =>
  [
    `${reports.filter(({ ok }) => ok).length} of ${reports.length} Scenes passed`,
    ...reports.map(({ id, ok, failure }) => {
      const depth = listed.find((one) => one.id === id)?.depth ?? 0;
      return `${'  '.repeat(depth)}${ok ? '✓' : '✗'} ${id}${failure === null ? '' : `: ${failure.reason}`}`;
    }),
  ].join('\n');

export const reportText = (report: Report, name: NameOf, after: string) => {
  const { failure } = report;
  const failedAt =
    failure === null
      ? report.scenes.length
      : report.scenes.findIndex(({ id }) => id === failure.scene);
  const mark = (at: number) =>
    at < failedAt ? '✓' : at === failedAt ? '✗' : '·';
  return [
    `${report.ok ? '✓ played' : '✗ failed'} ${report.id} · ${after}`,
    ...report.scenes.flatMap((scene, at) => [
      `${mark(at)} ${scene.name}${at > failedAt ? ' (not reached)' : EXPECT[scene.expect]}`,
      ...scene.steps.map(stepLine),
    ]),
    ...(failure === null
      ? []
      : [
          `failed: ${failure.reason}${failure.address === null ? '' : ` (at ${name(failure.address)})`}`,
        ]),
  ].join('\n');
};
