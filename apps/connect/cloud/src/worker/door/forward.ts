import { Effect } from 'effect';
import {
  type ComputerKind,
  isOnline,
  type ReportedPlugin,
  type Statuses,
  statusOf,
} from '@kestack/connect-protocol/heartbeat';
import {
  FORWARD_HEADER,
  forwardPath,
  signForward,
} from '@kestack/connect-protocol/forward';
import { belowMinimum } from '@kestack/connect-protocol/package';
import type { PluginEntry } from '@kestack/connect-protocol/hub';

export interface DoorComputer {
  readonly id: string;
  readonly name: string;
  readonly displayName: string | null;
  readonly url: string | null;
  readonly key: string;
  readonly lastSeen: number;
  readonly kind: ComputerKind | null;
  readonly reported: Readonly<Record<string, ReportedPlugin>>;
  readonly statuses: Statuses;
  readonly versions: Readonly<Record<string, string>>;
}

export interface Reached {
  readonly computer: DoorComputer;
  readonly url: string;
}

const PASSED = [
  'accept',
  'content-type',
  'range',
  'if-range',
  'if-none-match',
  'if-modified-since',
  'last-event-id',
];

const KEPT_BACK = ['set-cookie', 'set-cookie2'];

export const isOn = (entry: PluginEntry, computer: string) =>
  !entry.off.includes(computer);

export const reachable = (computer: DoorComputer, now: number) =>
  computer.url !== null && isOnline(computer, now);

const versionOf = (computer: DoorComputer, plugin: string) =>
  computer.versions[plugin] ?? '0.0.0';

const isReady = (computer: DoorComputer, plugin: string) =>
  statusOf(computer.statuses, plugin)?._tag === 'Ready';

export const newestFirst = (
  computers: ReadonlyArray<DoorComputer>,
  plugin: string,
): ReadonlyArray<DoorComputer> =>
  [...computers].sort((a, b) => {
    const ready = Number(isReady(b, plugin)) - Number(isReady(a, plugin));
    if (ready !== 0) return ready;
    const [older, newer] = [versionOf(a, plugin), versionOf(b, plugin)];
    return belowMinimum(older, newer) ? 1 : belowMinimum(newer, older) ? -1 : 0;
  });

export const newestOf = (
  computers: ReadonlyArray<DoorComputer>,
  plugin: string,
): DoorComputer | null => newestFirst(computers, plugin)[0] ?? null;

const reportedOf = (computer: DoorComputer, plugin: string) =>
  Object.hasOwn(computer.reported, plugin)
    ? computer.reported[plugin]!
    : undefined;

const isTitled = (computer: DoorComputer, plugin: string) => {
  const title = reportedOf(computer, plugin)?.title ?? '';
  return title !== '' && title !== plugin;
};

export const reportedTitle = (
  computers: ReadonlyArray<DoorComputer>,
  plugin: string,
): string | null => {
  const newest = newestOf(
    computers.filter((computer) => isTitled(computer, plugin)),
    plugin,
  );
  return newest === null ? null : reportedOf(newest, plugin)!.title;
};

export interface Sent {
  readonly method: string;
  readonly rest: string;
  readonly headers: Headers;
  readonly body: BodyInit | null;
}

export const send = (options: {
  readonly fetch: typeof globalThis.fetch;
  readonly computer: DoorComputer & { readonly url: string };
  readonly plugin: string;
  readonly at: number;
  readonly sent: Sent;
}) =>
  Effect.gen(function* () {
    const { computer, plugin, at, sent } = options;
    const path = forwardPath(plugin, sent.rest);
    const method = sent.method.toUpperCase();
    const signature = yield* Effect.promise(() =>
      signForward(
        computer.key,
        { method, plugin, computer: computer.id, path },
        at,
      ),
    );
    const headers = new Headers(sent.headers);
    headers.set(FORWARD_HEADER, signature);
    const hasBody = method !== 'GET' && method !== 'HEAD';
    const init: RequestInit & { duplex?: 'half' } = {
      method,
      headers,
      redirect: 'manual',
      ...(hasBody ? { body: sent.body, duplex: 'half' } : {}),
    };
    const answer = yield* Effect.tryPromise(() =>
      options.fetch(`${computer.url.replace(/\/+$/, '')}${path}`, init),
    );
    const back = new Headers(answer.headers);
    for (const name of KEPT_BACK) back.delete(name);
    return new Response(answer.body, {
      status: answer.status,
      statusText: answer.statusText,
      headers: back,
    });
  });

export const forward = (options: {
  readonly fetch: typeof globalThis.fetch;
  readonly request: Request;
  readonly computer: DoorComputer & { readonly url: string };
  readonly plugin: string;
  readonly rest: string;
  readonly at: number;
}) => {
  const { request } = options;
  const headers = new Headers();
  for (const name of PASSED) {
    const value = request.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  return send({
    ...options,
    sent: {
      method: request.method,
      rest: `${options.rest}${new URL(request.url).search}`,
      headers,
      body: request.body,
    },
  });
};
