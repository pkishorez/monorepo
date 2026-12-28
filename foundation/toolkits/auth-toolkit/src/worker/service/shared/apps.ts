/** A program signed in with a link and a code, such as a CLI. */
export interface CliApp {
  readonly kind: 'cli';
  /** What the Device Screen and the Home Page call it. */
  readonly name: string;
}

/** A phone or desktop app, signed in through the system's Sign-in Sheet. */
export interface NativeApp {
  readonly kind: 'native';
  /** What the Home Page calls it. */
  readonly name: string;
  /**
   * The scheme it is opened with when its sheet ends, such as
   * `app.example.notes`.
   *
   * It says which app is signing in.
   */
  readonly scheme: string;
  /**
   * The origins its own pages run at, such as `capacitor://localhost`.
   *
   * The endpoints a Device calls answer them through CORS, without credentials.
   */
  readonly origins: ReadonlyArray<string>;
}

export type KnownApp = CliApp | NativeApp;

/** One of your apps, for `apps` of `authWorker`. */
export const App = {
  /** A program signed in with a link and a code, such as a CLI. */
  Cli: (app: Omit<CliApp, 'kind'>): CliApp => ({ kind: 'cli', ...app }),
  /** A phone or desktop app, signed in through the system's Sign-in Sheet. */
  Native: (app: Omit<NativeApp, 'kind'>): NativeApp => ({
    kind: 'native',
    ...app,
  }),
};

export interface Apps {
  readonly named: (id: string | null | undefined) => KnownApp | undefined;
  readonly openedBy: (scheme: string) => string | undefined;
  readonly hasNative: boolean;
  readonly origins: ReadonlySet<string>;
}

const ID = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const SCHEME = /^[a-z][a-z0-9+.-]*$/;
const WEB_SCHEMES = new Set([
  'http',
  'https',
  'javascript',
  'data',
  'file',
  'blob',
]);
const ORIGIN = /^[a-z][a-z0-9+.-]*:\/\/[a-z0-9.-]+(?::\d{1,5})?$/;

const fail = (message: string): never => {
  throw new Error(`authWorker: ${message}`);
};

export const resolveApps = (
  apps: Readonly<Record<string, KnownApp>> = {},
): Apps => {
  const byId = new Map(Object.entries(apps));
  const byScheme = new Map<string, string>();
  const origins = new Set<string>();
  for (const [id, app] of byId) {
    if (!ID.test(id))
      fail(`"${id}" is not an app id such as "notes-cli": use a-z, 0-9, "-".`);
    if (!app.name.trim()) fail(`apps["${id}"] needs a name.`);
    if (app.kind !== 'native') continue;
    const scheme = app.scheme.toLowerCase();
    if (!SCHEME.test(scheme) || WEB_SCHEMES.has(scheme))
      fail(`"${app.scheme}" is not a native app scheme.`);
    if (byScheme.has(scheme))
      fail(`two apps are opened with the scheme "${app.scheme}".`);
    byScheme.set(scheme, id);
    for (const origin of app.origins) {
      if (!ORIGIN.test(origin))
        fail(`"${origin}" is not an origin such as "capacitor://localhost".`);
      origins.add(origin);
    }
  }
  return {
    named: (id) => (id ? byId.get(id) : undefined),
    openedBy: (scheme) => byScheme.get(scheme),
    hasNative: byScheme.size > 0,
    origins,
  };
};
