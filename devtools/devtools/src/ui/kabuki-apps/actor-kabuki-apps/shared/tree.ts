import type { KabukiSessionSummary } from '@kestack/devtools-kabuki/devtools';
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
  readonly status: SessionStatus;
  readonly path: string;
}

export interface ListedApp {
  readonly app: string;
  readonly sessions: ReadonlyArray<ListedSession>;
}

export interface TreeSession extends ListedSession {
  readonly current: boolean;
}

export interface TreeApp {
  readonly app: string;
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

export const appsIn = (read: SessionsRead): ReadonlyArray<ListedApp> => {
  const apps = new Map<string, Array<ListedSession>>();
  const oldestFirst = sessionsIn(read).toSorted(
    (one, other) => one.connectedAt - other.connectedAt,
  );
  for (const session of oldestFirst) {
    const listed = apps.get(session.app) ?? [];
    listed.push({
      name: session.name,
      status: session.status,
      path: pagePath(session.url),
    });
    apps.set(session.app, listed);
  }
  return [...apps]
    .map(([app, sessions]) => ({ app, sessions }))
    .toSorted((one, other) => one.app.localeCompare(other.app));
};

export const foldedApps = ({ data }: Seen) =>
  FoldedApps.chosen(data?.preferences?.value ?? NOTHING_KEPT);

export const sidebarTree = (
  self: Seen,
  shown: string | null,
): ReadonlyArray<TreeApp> => {
  const folded = foldedApps(self);
  return appsIn(sessionsRead(self)).map(({ app, sessions }) => ({
    app,
    label: `${app}, ${sessions.length} open`,
    open: !folded.includes(app),
    holdsCurrent: sessions.some(({ name }) => name === shown),
    sessions: sessions.map((session) => ({
      ...session,
      current: session.name === shown,
    })),
  }));
};

export const isListing = (self: Seen) => sessionsRead(self)._tag !== 'Pending';
