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

const namesIn = (apps: ReadonlyArray<ReleasedApp>) =>
  apps.map(({ name }) => name);

export const changesBetween = (
  yours: Release,
  latest: Release,
  used: ReadonlyArray<string>,
  running: ReadonlyArray<string>,
): Changes | null => {
  const isServerNew = yours.connect.server !== latest.connect.server;
  const isConnectNew = isServerNew || yours.connect.ui !== latest.connect.ui;
  const before = (id: string) => yours.apps.find((app) => app.id === id);
  const appsUsed = latest.apps.filter(({ id }) => used.includes(id));
  const isAppServerNew = ({ id, server }: ReleasedApp) =>
    before(id)?.server !== server;
  const appsRunning = latest.apps.filter(({ id }) => running.includes(id));
  const appsNew = latest.apps.filter(
    (app) =>
      before(app.id) === undefined ||
      (appsUsed.includes(app) &&
        (isAppServerNew(app) || before(app.id)?.ui !== app.ui)),
  );
  const changed = [...(isConnectNew ? ['Connect'] : []), ...namesIn(appsNew)];
  if (changed.length === 0) return null;
  return {
    changed,
    restarts: isServerNew
      ? ['Connect', ...namesIn(appsRunning)]
      : namesIn(appsRunning.filter(isAppServerNew)),
  };
};

export interface Changes {
  readonly changed: ReadonlyArray<string>;
  readonly restarts: ReadonlyArray<string>;
}

export type Release = typeof Release.Type;
export type ReleasedApp = typeof App.Type;
