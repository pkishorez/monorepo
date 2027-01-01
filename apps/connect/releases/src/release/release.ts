import { Schema } from 'effect';

const App = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  icon: Schema.String,
  description: Schema.String,
  connect: Schema.Int,
  server: Schema.String,
  ui: Schema.String,
});

export const Release = Schema.Struct({
  connect: Schema.Struct({
    number: Schema.Int,
    launcher: Schema.Int,
    server: Schema.String,
    ui: Schema.String,
  }),
  apps: Schema.Array(App),
});

const hasChanged = (yours: Files, latest: Files) =>
  yours.server !== latest.server || yours.ui !== latest.ui;

export const hasNewConnect = (yours: Release, latest: Release) =>
  hasChanged(yours.connect, latest.connect);

export const canRunAppsOf = (yours: Release, latest: Release) =>
  latest.connect.number <= yours.connect.number;

export const restartsOfConnect = (
  yours: Release,
  latest: Release,
  running: ReadonlyArray<ReleasedApp>,
): ReadonlyArray<string> =>
  yours.connect.server === latest.connect.server
    ? running
        .filter(({ id, server }) =>
          latest.apps.some((app) => app.id === id && app.server !== server),
        )
        .map(({ name }) => name)
    : ['Connect', ...running.map(({ name }) => name)];

const appUpdate = (
  yours: ReleasedApp,
  latest: ReleasedApp | undefined,
  isRunning: boolean,
) =>
  latest === undefined || !hasChanged(yours, latest)
    ? null
    : {
        restarts:
          isRunning && yours.server !== latest.server ? [latest.name] : [],
      };

export const appsFor = ({
  yours,
  latest,
  added,
  running,
}: {
  readonly yours: Release;
  readonly latest: Release;
  readonly added: ReadonlyArray<ReleasedApp>;
  readonly running: ReadonlyArray<string>;
}): AppsFor => {
  const canRunLatest = canRunAppsOf(yours, latest);
  const notIn =
    (apps: ReadonlyArray<ReleasedApp>) =>
    ({ id }: ReleasedApp) =>
      !apps.some((app) => app.id === id);
  const addable = (canRunLatest ? latest : yours).apps.filter(notIn(added));
  const now = [
    ...added.map((app) => ({
      ...app,
      update: canRunLatest
        ? appUpdate(
            app,
            latest.apps.find(({ id }) => id === app.id),
            running.includes(app.id),
          )
        : null,
    })),
    ...addable.map((app) => ({ ...app, update: null })),
  ].sort((one, other) => one.id.localeCompare(other.id));
  return { now, afterUpdate: latest.apps.filter(notIn(now)) };
};

interface Files {
  readonly server: string;
  readonly ui: string;
}

export interface AppsFor {
  readonly now: ReadonlyArray<
    ReleasedApp & {
      readonly update: { readonly restarts: ReadonlyArray<string> } | null;
    }
  >;
  readonly afterUpdate: ReadonlyArray<ReleasedApp>;
}

export type Release = typeof Release.Type;
export type ReleasedApp = typeof App.Type;
