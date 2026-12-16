import { olderThan } from '@kestack/connect-plugin-contract/shared';
import type { Generations } from '@kestack/connect-plugin-contract/package';
import type { Behind } from '@kestack/connect-cloud-contract/hub';
import {
  type ReleaseList,
  releaseOf,
  releaseVersion,
} from '@kestack/connect-cloud-contract/releases';
import { brokenContracts } from '@kestack/connect-cloud-contract/update';

export interface Newest {
  readonly releases: ReleaseList;
  readonly contracts: Generations;
  readonly cli: string | null;
}

interface Standing {
  readonly contracts: Readonly<Record<string, number>> | null;
  readonly reported: Readonly<
    Record<string, { readonly version: string; readonly actions?: number }>
  >;
}

const reportedOf = (computer: Standing, plugin: string) =>
  Object.hasOwn(computer.reported, plugin)
    ? computer.reported[plugin]!
    : undefined;

export const isRequired = (computer: Standing, newest: Newest) =>
  computer.contracts === null ||
  brokenContracts(computer.contracts, newest.contracts).length > 0;

export const isPluginRequired = (
  computer: Standing,
  plugin: string,
  newest: Newest,
) => {
  const actions = reportedOf(computer, plugin)?.actions;
  const listed = releaseOf(newest.releases, plugin)?.actions;
  return actions !== undefined && listed !== undefined && actions !== listed;
};

const isPluginBehind = (computer: Standing, plugin: string, newest: Newest) => {
  const from = releaseOf(newest.releases, plugin)?.from;
  const version = reportedOf(computer, plugin)?.version ?? '';
  return (
    from?._tag === 'Archive' &&
    version !== '' &&
    version !== releaseVersion(from.hash)
  );
};

type Running = Standing & { readonly version: string };

const newerCliOf = (computer: Running, newest: Newest) =>
  newest.cli !== null && olderThan(computer.version, newest.cli)
    ? newest.cli
    : null;

export const needsNewRuntime = (computer: Running, newest: Newest) =>
  newerCliOf(computer, newest) !== null || isRequired(computer, newest);

export const behindOf = (
  computer: Running,
  plugins: ReadonlyArray<string>,
  newest: Newest,
): Behind | undefined => {
  const cli = newerCliOf(computer, newest);
  const behind = plugins.filter((plugin) =>
    isPluginBehind(computer, plugin, newest),
  );
  const required = isRequired(computer, newest);
  const requiredPlugins = plugins.filter((plugin) =>
    isPluginRequired(computer, plugin, newest),
  );
  return cli === null &&
    behind.length === 0 &&
    !required &&
    requiredPlugins.length === 0
    ? undefined
    : { cli, plugins: behind, required, requiredPlugins };
};
