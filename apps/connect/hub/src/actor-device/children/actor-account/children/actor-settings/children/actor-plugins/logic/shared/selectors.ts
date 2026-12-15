import type { InstanceOf } from '@kestack/kabuki/types';
import {
  asksForAnything,
  attemptOf,
  type Change,
  failureOf,
  moreAskedOf,
  pendingOf,
  type Permissions,
  permissionLinesOf,
  type Runner,
  titleOf,
} from '../../../../../../logic/shared/index.ts';
import type { Offered, PluginsShape } from './shape.ts';

type Data = NonNullable<InstanceOf<typeof PluginsShape>['data']>;

interface Held {
  readonly data?:
    | {
        readonly offered?: { readonly value: ReadonlyArray<Offered> | null };
        readonly accepted?: {
          readonly value: Data['accepted']['value'] | null;
        };
      }
    | undefined;
}

type Self = Pick<InstanceOf<typeof PluginsShape>, 'model' | 'props'> & Held;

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
  readonly origin: string;
  readonly removing: boolean;
  readonly failure: Failed | null;
  readonly places: ReadonlyArray<Place>;
  readonly uses: ReadonlyArray<string>;
  readonly asksMore: boolean;
}

export interface Review {
  readonly plugin: string;
  readonly title: string;
  readonly permissions: Permissions;
  readonly more: Permissions;
}

const acceptedOf = ({ data }: Self, plugin: string) => {
  const result = data?.accepted?.value;
  return result == null || result._tag === 'Pending'
    ? null
    : (result.value?.find((row) => row.plugin === plugin) ?? null);
};

const offeredOf = ({ data }: Self, plugin: string): Permissions | null =>
  (data?.offered?.value ?? []).find(({ name }) => name === plugin)
    ?.permissions ?? null;

const moreOf = (self: Self, plugin: string): Permissions | null => {
  const offered = offeredOf(self, plugin);
  if (offered === null) return null;
  return moreAskedOf(offered, acceptedOf(self, plugin));
};

const failedOf = (write: ReturnType<typeof failureOf>): Failed | null =>
  write === null || write.failed === null
    ? null
    : {
        id: write.id,
        change: write.change,
        attempt: attemptOf(write.change),
        reason: write.failed,
      };

export const pluginRowsOf = (self: Self): ReadonlyArray<PluginRow> => {
  const { model, props } = self;
  return props.plugins.map((plugin) => {
    const removal = `#remove/${plugin.name}`;
    const offered = offeredOf(self, plugin.name);
    const more = moreOf(self, plugin.name);
    return {
      plugin: plugin.name,
      title: titleOf(props.computers, plugin.name),
      origin: plugin.kind === 'official' ? 'Official' : plugin.source,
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
      uses: offered === null ? [] : permissionLinesOf(offered),
      asksMore:
        more !== null &&
        asksForAnything(more) &&
        acceptedOf(self, plugin.name) !== null,
    };
  });
};

export const reviewOf = (self: Self): Review | null => {
  const plugin = self.model.reviewing;
  if (plugin === null) return null;
  const offered = offeredOf(self, plugin);
  const more = moreOf(self, plugin);
  return offered === null || more === null
    ? null
    : {
        plugin,
        title: titleOf(self.props.computers, plugin),
        permissions: offered,
        more,
      };
};
