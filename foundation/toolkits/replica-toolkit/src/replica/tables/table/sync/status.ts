import { Effect, Queue, Stream } from 'effect';
import type { SyncStatus } from '../../../../contract/index.js';
import type { RunPhase } from './strategies/index.js';

export type Phase =
  | 'loading-disk'
  | RunPhase
  | 'following'
  | 'paused'
  | 'backing-off'
  | 'gc-waiting';

export interface PartStatus {
  readonly phase: Phase;
  readonly loaded: boolean;
  readonly following: boolean;
  readonly paused: boolean;
  readonly mountedAt: number;
  readonly checkedAt: number | null;
  readonly stale: boolean;
  readonly staleTime: number | null;
  readonly failures: number;
  readonly error: unknown;
  readonly diskError: string | null;
  readonly hasOlder: boolean;
  readonly loadingOlder: boolean;
  readonly state: unknown;
}

export interface Reading extends PartStatus {
  readonly syncs: boolean;
}

export interface SavedSync {
  readonly state: unknown;
  readonly checkedAt: number | null;
  readonly stale: boolean;
  readonly failures: number;
  readonly error: string | null;
  readonly hasOlder: boolean;
}

export type StatusEvent =
  | {
      readonly _tag: 'Loaded';
      readonly saved: SavedSync | undefined;
      readonly running: boolean;
      readonly now: number;
    }
  | { readonly _tag: 'LoadFailed'; readonly error: string }
  | { readonly _tag: 'Saved'; readonly saved: SavedSync | undefined }
  | { readonly _tag: 'Started'; readonly now: number }
  | { readonly _tag: 'Stopped' }
  | { readonly _tag: 'Leading' }
  | { readonly _tag: 'Following' }
  | { readonly _tag: 'Paused' }
  | { readonly _tag: 'Unpaused' }
  | { readonly _tag: 'Phase'; readonly phase: RunPhase }
  | {
      readonly _tag: 'Fetched';
      readonly checkedAt: number;
      readonly hasOlder: boolean;
      readonly state: unknown;
    }
  | { readonly _tag: 'Recovered' }
  | {
      readonly _tag: 'Failed';
      readonly failures: number;
      readonly error: unknown;
    }
  | { readonly _tag: 'Crashed'; readonly error: string }
  | { readonly _tag: 'Older'; readonly loading: boolean }
  | { readonly _tag: 'Released' }
  | { readonly _tag: 'Held' }
  | { readonly _tag: 'Reset'; readonly now: number };

export interface Signal<A> {
  readonly get: () => A;
  readonly update: (change: (current: A) => A) => void;
  readonly listen: (heard: (value: A) => void) => () => void;
  readonly changes: Stream.Stream<A>;
}

export const signal = <A>(initial: A): Signal<A> => {
  let current = initial;
  const listeners = new Set<(value: A) => void>();
  const listen = (heard: (value: A) => void) => {
    listeners.add(heard);
    return () => void listeners.delete(heard);
  };
  return {
    get: () => current,
    update: (change) => {
      current = change(current);
      for (const heard of Array.from(listeners)) heard(current);
    },
    listen,
    changes: Stream.callback<A>(
      (queue) =>
        Effect.acquireRelease(
          Effect.sync(() => {
            Queue.offerUnsafe(queue, current);
            return listen((value) => void Queue.offerUnsafe(queue, value));
          }),
          (stop) => Effect.sync(stop),
        ),
      { bufferSize: 1, strategy: 'sliding' },
    ),
  };
};

export const messageOf = (error: unknown): string => {
  if (typeof error === 'string') return error;
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error !== null) {
    const { message, _tag } = error as {
      readonly message?: unknown;
      readonly _tag?: unknown;
    };
    if (typeof message === 'string' && message !== '') return message;
    if (typeof _tag === 'string') return _tag;
  }
  return String(error);
};

export const savedOf = (value: unknown): SavedSync | undefined => {
  if (typeof value !== 'object' || value === null) return undefined;
  const saved = value as Partial<SavedSync>;
  return {
    state: saved.state ?? null,
    checkedAt: typeof saved.checkedAt === 'number' ? saved.checkedAt : null,
    stale: saved.stale === true,
    failures: typeof saved.failures === 'number' ? saved.failures : 0,
    error: typeof saved.error === 'string' ? saved.error : null,
    hasOlder: saved.hasOlder === true,
  };
};

export const freshFor = (
  checkedAt: number | null,
  staleTime: number | null,
  since: number,
  now: number,
): number => {
  if (checkedAt === null) return 0;
  if (staleTime === null) return checkedAt < since ? 0 : Infinity;
  return Math.max(0, staleTime - (now - checkedAt));
};

export const isStale = (part: PartStatus, now: number): boolean =>
  part.stale ||
  freshFor(part.checkedAt, part.staleTime, part.mountedAt, now) === 0;

export const initialStatus = (
  mountedAt: number,
  staleTime: number | null,
): PartStatus => ({
  phase: 'loading-disk',
  loaded: false,
  following: false,
  paused: false,
  mountedAt,
  checkedAt: null,
  stale: false,
  staleTime,
  failures: 0,
  error: null,
  diskError: null,
  hasOlder: false,
  loadingOlder: false,
  state: null,
});

const withSaved = (
  status: PartStatus,
  saved: SavedSync | undefined,
): PartStatus =>
  saved === undefined
    ? status
    : {
        ...status,
        checkedAt: saved.checkedAt,
        stale: saved.stale,
        failures: saved.failures,
        error: saved.failures > 0 ? (saved.error ?? 'sync failed') : null,
        hasOlder: saved.hasOlder,
        state: saved.state,
      };

const settled = (
  status: PartStatus,
  running: boolean,
  now: number,
): PartStatus => ({
  ...status,
  loaded: true,
  diskError: null,
  phase:
    status.phase !== 'loading-disk'
      ? status.phase
      : running && isStale(status, now)
        ? 'catching-up'
        : 'idle',
});

const onLoad = (status: PartStatus, event: StatusEvent): PartStatus => {
  switch (event._tag) {
    case 'Loaded':
      return settled(withSaved(status, event.saved), event.running, event.now);
    case 'LoadFailed':
      return {
        ...status,
        loaded: true,
        phase: status.phase === 'loading-disk' ? 'idle' : status.phase,
        failures: status.failures + 1,
        error: event.error,
        diskError: event.error,
      };
    case 'Saved':
      return withSaved(status, event.saved);
    case 'Started':
      return status.loaded && isStale(status, event.now)
        ? { ...status, phase: 'catching-up' }
        : status;
    case 'Stopped':
      return {
        ...status,
        following: false,
        paused: false,
        loadingOlder: false,
        phase: status.loaded ? 'idle' : status.phase,
      };
    default:
      return onRun(status, event);
  }
};

const onRun = (status: PartStatus, event: StatusEvent): PartStatus => {
  switch (event._tag) {
    case 'Leading':
      return { ...status, following: false };
    case 'Following':
      return { ...status, following: true, phase: 'following' };
    case 'Paused':
      return { ...status, paused: true, following: false, phase: 'paused' };
    case 'Unpaused':
      return { ...status, paused: false };
    case 'Phase':
      return { ...status, phase: event.phase };
    case 'Fetched':
      return {
        ...status,
        checkedAt: event.checkedAt,
        stale: false,
        hasOlder: event.hasOlder,
        state: event.state,
        diskError: null,
      };
    case 'Recovered':
      return { ...status, failures: 0, error: null };
    case 'Failed':
      return {
        ...status,
        phase: 'backing-off',
        failures: event.failures,
        error: event.error,
      };
    case 'Crashed':
      return { ...status, failures: status.failures + 1, error: event.error };
    case 'Older':
      return { ...status, loadingOlder: event.loading };
    default:
      return onLease(status, event);
  }
};

const onLease = (status: PartStatus, event: StatusEvent): PartStatus => {
  switch (event._tag) {
    case 'Released':
      return { ...status, phase: 'gc-waiting' };
    case 'Held':
      return status.phase === 'gc-waiting'
        ? { ...status, phase: 'idle' }
        : status;
    case 'Reset':
      return initialStatus(event.now, status.staleTime);
    default:
      return status;
  }
};

export const transition = (
  status: PartStatus,
  event: StatusEvent,
): PartStatus => onLoad(status, event);

const isFetching = (part: Reading, now: number) =>
  part.phase === 'catching-up' || (part.following && isStale(part, now));

export const combine = (
  parts: ReadonlyArray<Reading>,
  now: number,
): SyncStatus => {
  const syncing = parts.filter(({ syncs }) => syncs);
  const unreadable = parts.filter(({ diskError }) => diskError !== null);
  const failing = syncing.filter(
    ({ failures, error }) => failures > 0 && error !== null,
  );
  const times = parts.flatMap(({ checkedAt }) => checkedAt ?? []);
  return {
    loaded: parts.every(({ loaded }) => loaded),
    syncs: syncing.length > 0,
    synced: syncing.every(({ checkedAt }) => checkedAt !== null),
    fetching: syncing.some((part) => isFetching(part, now)),
    stale: syncing.some((part) => isStale(part, now)),
    paused: syncing.some(({ paused }) => paused),
    hasOlder: syncing.some(({ hasOlder }) => hasOlder),
    loadingOlder: syncing.some(({ loadingOlder }) => loadingOlder),
    at: times.length === 0 ? 0 : Math.min(...times),
    failures: Math.max(
      unreadable.length > 0 ? 1 : 0,
      ...failing.map(({ failures }) => failures),
    ),
    error: unreadable[0]?.diskError ?? failing[0]?.error ?? null,
  };
};

export type { SyncStatus };
