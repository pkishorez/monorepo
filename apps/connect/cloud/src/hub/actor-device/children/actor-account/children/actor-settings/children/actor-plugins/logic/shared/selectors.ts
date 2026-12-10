import { Effect, Result } from 'effect';
import type { InstanceOf } from '@kestack/kabuki/types';
import { nameOfSource, parseSource } from '@kestack/connect-protocol/package';
import {
  attemptOf,
  type Change,
  failureOf,
  pendingOf,
  type Plugin,
  type Runner,
  titleOf,
} from '../../../../../../logic/shared/index.ts';
import type { PluginsShape } from './shape.ts';

type Self = Pick<InstanceOf<typeof PluginsShape>, 'model' | 'props'>;

export const problemOf = (
  draft: string,
  plugins: ReadonlyArray<Plugin>,
): string | null => {
  const parsed = Effect.runSync(Effect.result(parseSource(draft)));
  const source = Result.isSuccess(parsed) ? parsed.success : null;
  const name = source === null ? null : nameOfSource(source);
  if (source === null || source._tag !== 'GitHub' || name === null)
    return 'Use a GitHub address: github.com/<owner>/<repo>#<app>.';
  const taken = plugins.find((plugin) => plugin.name === name);
  if (taken?.official === true)
    return `${name} is an official app’s name, so it’s reserved.`;
  if (taken !== undefined) return `You already have an app named ${name}.`;
  return null;
};

export const shownProblemOf = ({ model, props }: Self): string | null =>
  model.problem ??
  (model.draft.includes('#') ? problemOf(model.draft, props.plugins) : null);

export const canAddOf = ({ model }: Self) =>
  !model.adding && model.draft.trim() !== '';

export interface Failed {
  readonly id: string;
  readonly change: Change;
  readonly attempt: string;
  readonly reason: string;
}

export interface Place {
  readonly computer: string;
  readonly name: string;
  readonly on: boolean;
  readonly runner: Runner;
  readonly busy: boolean;
  readonly failure: Failed | null;
}

export interface PluginRow {
  readonly plugin: string;
  readonly title: string;
  readonly source: string;
  readonly official: boolean;
  readonly removing: boolean;
  readonly failure: Failed | null;
  readonly places: ReadonlyArray<Place>;
}

const failedOf = (write: ReturnType<typeof failureOf>): Failed | null =>
  write === null || write.failed === null
    ? null
    : {
        id: write.id,
        change: write.change,
        attempt: attemptOf(write.change),
        reason: write.failed,
      };

export const pluginRowsOf = ({
  model,
  props,
}: Self): ReadonlyArray<PluginRow> =>
  props.plugins.map((plugin) => {
    const removal = `#remove/${plugin.name}`;
    return {
      plugin: plugin.name,
      title: titleOf(props.computers, plugin.name),
      source: plugin.source,
      official: plugin.official,
      removing: pendingOf(model.writes, removal) !== null,
      failure: failedOf(failureOf(model.writes, removal)),
      places: props.computers.map((computer) => {
        const id = `${computer.id}/${plugin.name}`;
        const listed = computer.plugins.find(
          (each) => each.plugin === plugin.name,
        );
        const pending = pendingOf(model.writes, id);
        return {
          computer: computer.id,
          name: computer.name,
          on:
            pending?._tag === 'TurnOn'
              ? true
              : pending?._tag === 'TurnOff'
                ? false
                : (listed?.on ?? false),
          runner: listed?.runner ?? 'process',
          busy: pending !== null,
          failure: failedOf(failureOf(model.writes, id)),
        };
      }),
    };
  });
