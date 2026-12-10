import { Effect } from 'effect';
import {
  isOnline,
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

export const newestOf = (
  computers: ReadonlyArray<DoorComputer>,
  plugin: string,
): DoorComputer | null =>
  [...computers].sort((a, b) => {
    const ready = Number(isReady(b, plugin)) - Number(isReady(a, plugin));
    if (ready !== 0) return ready;
    const [older, newer] = [versionOf(a, plugin), versionOf(b, plugin)];
    return belowMinimum(older, newer) ? 1 : belowMinimum(newer, older) ? -1 : 0;
  })[0] ?? null;

export const forward = (options: {
  readonly fetch: typeof globalThis.fetch;
  readonly request: Request;
  readonly computer: DoorComputer & { readonly url: string };
  readonly plugin: string;
  readonly rest: string;
  readonly at: number;
}) =>
  Effect.gen(function* () {
    const { request, computer, plugin, rest, at } = options;
    const search = new URL(request.url).search;
    const path = `${forwardPath(plugin, rest)}${search}`;
    const method = request.method.toUpperCase();
    const signature = yield* Effect.promise(() =>
      signForward(
        computer.key,
        { method, plugin, computer: computer.id, path },
        at,
      ),
    );
    const headers = new Headers();
    for (const name of PASSED) {
      const value = request.headers.get(name);
      if (value !== null) headers.set(name, value);
    }
    headers.set(FORWARD_HEADER, signature);
    const hasBody = method !== 'GET' && method !== 'HEAD';
    const init: RequestInit & { duplex?: 'half' } = {
      method,
      headers,
      redirect: 'manual',
      ...(hasBody ? { body: request.body, duplex: 'half' } : {}),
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
