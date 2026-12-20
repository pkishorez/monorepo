import { Effect } from 'effect';
import {
  type ListedScene,
  type Report,
  SceneRefused,
} from '../../../rpc/session/contract/index.ts';
import type { NameOf } from './names.ts';

const NOT_PLAYED = 'not played';

const partOf = ({ id, parent }: ListedScene) =>
  parent === null ? id : id.slice(parent.length + 1);

const KINDS = {
  app: 'app: played in the app, from how it opens',
  isolated: 'isolated: one Actor mounted alone, its id Actor:name',
} as const;

const kindOf = (one: ListedScene) => one.kind ?? 'app';

export const scenesText = (listed: ReadonlyArray<ListedScene>) =>
  listed.length === 0
    ? 'no Scenes: the app runs no FakeWorld, or its FakeWorld was given none'
    : [
        `${listed.length} ${listed.length === 1 ? 'Scene' : 'Scenes'}, each its last id part and name; kabuki_play takes the part, or the whole id when two share it`,
        ...(['app', 'isolated'] as const).flatMap((kind) => {
          const here = listed.filter((one) => kindOf(one) === kind);
          return here.length === 0
            ? []
            : [
                KINDS[kind],
                ...here.map(
                  (one) =>
                    `${'  '.repeat(one.depth + 1)}${partOf(one)}  ${one.name}`,
                ),
              ];
        }),
      ].join('\n');

export const sceneOf = (listed: ReadonlyArray<ListedScene>, given: string) => {
  const exact = listed.find(({ id }) => id === given);
  if (exact) return Effect.succeed(exact);
  const ending = listed.filter(({ id }) => id.endsWith(`/${given}`));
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
