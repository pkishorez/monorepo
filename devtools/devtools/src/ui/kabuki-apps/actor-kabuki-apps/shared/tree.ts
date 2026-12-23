import { SESSION_KINDS } from '@kestack/devtools-kabuki/devtools';
import type {
  KabukiSessionSummary,
  SessionKind,
} from '@kestack/devtools-kabuki/devtools';
import { sessionsIn, sessionsRead } from '../../../replica/index.js';
import type { Chosen, SessionsRead } from '../../../replica/index.js';
import { FoldedApps } from '../shape.js';

interface Seen {
  readonly data?: {
    readonly sessions?: { readonly value: SessionsRead };
    readonly preferences?: { readonly value: Chosen };
  };
}

const NOTHING_KEPT: Chosen = { _tag: 'Pending' };

export type SessionStatus = KabukiSessionSummary['status'];

export interface ListedSession {
  readonly name: string;
  readonly title: string;
  readonly status: SessionStatus;
  readonly path: string;
}

export interface ListedApp {
  readonly app: string;
  readonly kind: SessionKind;
  readonly sessions: ReadonlyArray<ListedSession>;
}

export interface TreeSession extends ListedSession {
  readonly current: boolean;
}

export interface TreeApp {
  readonly app: string;
  readonly kind: SessionKind;
  readonly label: string;
  readonly open: boolean;
  readonly holdsCurrent: boolean;
  readonly sessions: ReadonlyArray<TreeSession>;
}

const pagePath = (url: string) => {
  if (!URL.canParse(url)) return url;
  const { pathname, search } = new URL(url);
  return `${pathname}${search}`;
};

const titleIn = ({ name, app }: KabukiSessionSummary) =>
  name.startsWith(`${app}.`) ? name.slice(app.length + 1) : name;

export const appsIn = (read: SessionsRead): ReadonlyArray<ListedApp> => {
  const apps = new Map<
    string,
    { readonly kind: SessionKind; readonly sessions: Array<ListedSession> }
  >();
  const oldestFirst = sessionsIn(read).toSorted(
    (one, other) => one.connectedAt - other.connectedAt,
  );
  for (const session of oldestFirst) {
    const listed = apps.get(session.app) ?? {
      kind: session.kind,
      sessions: [],
    };
    listed.sessions.push({
      name: session.name,
      title: titleIn(session),
      status: session.status,
      path: pagePath(session.url),
    });
    apps.set(session.app, listed);
  }
  return [...apps]
    .map(([app, listed]) => ({ app, ...listed }))
    .toSorted((one, other) => one.app.localeCompare(other.app));
};

export const foldedApps = ({ data }: Seen) =>
  FoldedApps.chosen(data?.preferences?.value ?? NOTHING_KEPT);

export const sidebarTree = (
  self: Seen,
  shown: string | null,
): ReadonlyArray<TreeApp> => {
  const folded = foldedApps(self);
  return appsIn(sessionsRead(self)).map(({ app, kind, sessions }) => ({
    app,
    kind,
    label: [
      app,
      ...(kind === 'Program' ? [SESSION_KINDS.Program] : []),
      `${sessions.length} open`,
    ].join(', '),
    open: !folded.includes(app),
    holdsCurrent: sessions.some(({ name }) => name === shown),
    sessions: sessions.map((session) => ({
      ...session,
      current: session.name === shown,
    })),
  }));
};

export const isListing = (self: Seen) => sessionsRead(self)._tag !== 'Pending';
