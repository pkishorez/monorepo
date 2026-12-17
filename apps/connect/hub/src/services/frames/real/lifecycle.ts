import { Effect, Stream } from 'effect';
import {
  HostRefused,
  LifecycleRpc,
  type PageUpdate,
  type PageVersion,
} from '@kestack/connect-host-contract';
import type { Listing } from '../../cloud/contract/index.ts';
import type { FrameEvent } from '../contract/index.ts';
import type { Shown } from './board.ts';
import { runningOf, storageOf } from './computers.ts';
import type { Hosting } from './host.ts';

const versionOf = ({ version, installed }: Shown): PageVersion | null => {
  const shown = version ?? installed?.version ?? null;
  return shown === null ? null : { version: shown, note: '', builtAt: null };
};

const newest = (versions: ReadonlyArray<string>) =>
  versions.toSorted((one, other) =>
    other.localeCompare(one, 'en', { numeric: true }),
  )[0] ?? null;

const servedIn = (plugin: string, listing: Listing & { _tag: 'Listed' }) =>
  newest(
    listing.computers
      .filter(({ online }) => online)
      .flatMap(({ plugins }) =>
        plugins.flatMap((each) =>
          each.plugin === plugin && each.on && each.version !== null
            ? [each.version]
            : [],
        ),
      ),
  );

const updateOf = (
  plugin: string,
  local: boolean,
  shown: Shown,
  listing: Listing | null,
): PageUpdate | null => {
  if (listing === null) return null;
  if (listing._tag === 'Unreachable') return { state: 'offline', served: null };
  const served = servedIn(plugin, listing);
  const loaded = versionOf(shown)?.version ?? null;
  if (served === null || loaded === null || served === loaded)
    return { state: 'current', served };
  if (!local || shown.installed?.failed != null)
    return { state: 'stuck', served };
  return { state: 'updating', served };
};

const sameKeep = (one: ReadonlyArray<string>, other: ReadonlyArray<string>) =>
  one.join('\n') === other.join('\n');

const computersPlans = ({ cloud, at }: Hosting) =>
  runningOf(cloud, at).pipe(
    Stream.map((computers) => computers.map(({ id }) => id).toSorted()),
    Stream.changesWith(sameKeep),
    Stream.zipWithIndex,
    Stream.map(([keep, asked]) => ({
      id: `${at.account}/${asked}`,
      plan: { _tag: 'Computers' as const, account: at.account, keep },
    })),
  );

const accountsPlans = ({ signedIn, at }: Hosting) =>
  signedIn.pipe(
    Stream.map((accounts) => accounts.toSorted()),
    Stream.changesWith(sameKeep),
    Stream.zipWithIndex,
    Stream.map(([keep, asked]) => ({
      id: `${at.account}/accounts/${asked}`,
      plan: { _tag: 'Accounts' as const, keep },
    })),
  );

export const lifecycleHandlers = (hosting: Hosting) => {
  const { at, board, local, around, cloud } = hosting;
  const emit = (event: FrameEvent) => board.emit(at, event);
  const onPhone = (event: FrameEvent) =>
    local
      ? emit(event)
      : Effect.fail(
          new HostRefused({ why: 'This app’s page is not kept here.' }),
        );
  return LifecycleRpc.toLayer({
    Page: () =>
      Stream.zipLatestAll(
        around.space,
        around.theme,
        board.shownAt(at),
        Stream.concat(Stream.make(null), cloud.listing(at.account)),
      ).pipe(
        Stream.map(([space, theme, shown, listing]) => {
          const update = updateOf(at.plugin, local, shown, listing);
          return {
            insets: space.insets,
            screen: space.screen,
            ...(space.keyboard > 0 ? { keyboard: space.keyboard } : {}),
            ...theme,
            version: versionOf(shown),
            installed: local ? shown.installed : null,
            ...(update === null ? {} : { update }),
            account: at.account,
            storage: storageOf(local),
          };
        }),
        Stream.changesWith(
          (one, other) => JSON.stringify(one) === JSON.stringify(other),
        ),
      ),
    Drawn: () => emit({ _tag: 'Ready' }),
    SetImmersive: ({ immersive }) => emit({ _tag: 'Fills', fills: immersive }),
    OpenSettings: ({ place }) => emit({ _tag: 'SettingsAsked', place }),
    CheckForUpdate: () => onPhone({ _tag: 'CheckAsked' }),
    UpdateNow: () => onPhone({ _tag: 'UpdateAsked' }),
    Tidy: () =>
      local
        ? Stream.merge(accountsPlans(hosting), computersPlans(hosting))
        : computersPlans(hosting),
    Tidied: ({ id, failed }) =>
      failed === null
        ? Effect.void
        : Effect.logWarning(`${at.plugin} could not tidy ${id}: ${failed}`),
  });
};
