import type { SnapshotType } from '@kestack/std-toolkit/eschema';
import type { ContractSnapshot, RpcShape } from './document.ts';

/**
 * One difference between two contract snapshots.
 *
 * It is `quiet` when a client built with the older snapshot still works with a
 * server built with the newer one, and `breaking` when it may not.
 */
export interface ContractChange {
  readonly impact: 'quiet' | 'breaking';
  readonly rpc: string;
  readonly path: readonly string[];
  readonly reason: string;
}

type Found = Omit<ContractChange, 'rpc'>;

type Reader = 'client' | 'server';

const canonical = (value: unknown): string =>
  Array.isArray(value)
    ? `[${value.map(canonical).join(',')}]`
    : value !== null && typeof value === 'object'
      ? `{${Object.entries(value)
          .filter(([, nested]) => nested !== undefined)
          .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
          .map(([key, nested]) => `${JSON.stringify(key)}:${canonical(nested)}`)
          .join(',')}}`
      : JSON.stringify(value);

const same = (a: unknown, b: unknown) => canonical(a) === canonical(b);

const quiet = (path: readonly string[], reason: string): Found => ({
  impact: 'quiet',
  path,
  reason,
});

const breaking = (path: readonly string[], reason: string): Found => ({
  impact: 'breaking',
  path,
  reason,
});

const checksOf = (shape: SnapshotType) =>
  'checks' in shape ? (shape.checks ?? []) : [];

const leaf = (shape: SnapshotType) => {
  const {
    checks: _checks,
    entityReference: _reference,
    ...rest
  } = shape as SnapshotType & { checks?: unknown; entityReference?: unknown };
  return rest;
};

const tagOf = (member: SnapshotType): string => {
  if (member.type === 'literal' && checksOf(member).length === 0)
    return JSON.stringify(member.value);
  if (member.type === 'struct') {
    const tag = member.fields.find(({ name }) => name === '_tag')?.type;
    if (tag?.type === 'literal') return String(tag.value);
  }
  return canonical(member);
};

function structChanges(
  before: Extract<SnapshotType, { type: 'struct' }>,
  after: Extract<SnapshotType, { type: 'struct' }>,
  path: readonly string[],
  reader: Reader,
): readonly Found[] {
  const prior = new Map(before.fields.map((field) => [field.name, field]));
  const next = new Map(after.fields.map((field) => [field.name, field]));
  return [...new Set([...prior.keys(), ...next.keys()])].flatMap((name) => {
    const old = prior.get(name);
    const now = next.get(name);
    const at = [...path, name];
    if (old === undefined)
      return now!.optional
        ? [quiet(at, 'a new optional field')]
        : [breaking(at, 'a new required field')];
    if (now === undefined) return [breaking(at, 'a field was removed')];
    if ((old.optional ?? false) !== (now.optional ?? false))
      return [
        breaking(
          at,
          now.optional
            ? 'a required field became optional'
            : 'an optional field became required',
        ),
      ];
    return shapeChanges(old.type, now.type, at, reader);
  });
}

const NO_ERRORS: SnapshotType = { type: 'union', members: [] };

const membersOf = (shape: SnapshotType): readonly SnapshotType[] =>
  shape.type === 'union' ? shape.members : [shape];

const repeatedTags = (members: readonly SnapshotType[]): readonly string[] =>
  members.map(tagOf).filter((tag, at, tags) => tags.indexOf(tag) !== at);

function choiceChanges(
  before: readonly SnapshotType[],
  after: readonly SnapshotType[],
  path: readonly string[],
  reader: Reader,
): readonly Found[] {
  const repeated = new Set([...repeatedTags(before), ...repeatedTags(after)]);
  const keyed = (members: readonly SnapshotType[]) =>
    new Map(
      members.map((member) => {
        const tag = tagOf(member);
        return [repeated.has(tag) ? canonical(member) : tag, member];
      }),
    );
  const prior = keyed(before);
  const next = keyed(after);
  const added = reader === 'server' ? quiet : breaking;
  const removed = reader === 'server' ? breaking : quiet;
  return [...new Set([...prior.keys(), ...next.keys()])].flatMap((key) => {
    const old = prior.get(key);
    const now = next.get(key);
    const at = [...path, key];
    if (old === undefined) return [added(at, 'a new choice')];
    if (now === undefined) return [removed(at, 'a choice was removed')];
    return shapeChanges(old, now, at, reader);
  });
}

function shapeChanges(
  before: SnapshotType,
  after: SnapshotType,
  path: readonly string[],
  reader: Reader,
): readonly Found[] {
  if (same(before, after)) return [];
  if (before.type === 'union' || after.type === 'union') {
    const unionChecks = (shape: SnapshotType) =>
      shape.type === 'union' ? checksOf(shape) : [];
    return [
      ...(same(unionChecks(before), unionChecks(after))
        ? []
        : [breaking(path, 'a check changed')]),
      ...choiceChanges(membersOf(before), membersOf(after), path, reader),
    ];
  }
  if (before.type !== after.type)
    return [
      breaking(path, `the type changed from ${before.type} to ${after.type}`),
    ];
  const checks = same(checksOf(before), checksOf(after))
    ? []
    : [breaking(path, 'a check changed')];
  const nested = (): readonly Found[] => {
    switch (before.type) {
      case 'struct':
        return structChanges(before, after as typeof before, path, reader);
      case 'array':
        return shapeChanges(
          before.element,
          (after as typeof before).element,
          [...path, '[]'],
          reader,
        );
      case 'record':
        return shapeChanges(
          before.value,
          (after as typeof before).value,
          [...path, '{}'],
          reader,
        );
      case 'recursive':
        return shapeChanges(
          before.body,
          (after as typeof before).body,
          path,
          reader,
        );
      default:
        return same(leaf(before), leaf(after))
          ? []
          : [breaking(path, 'the type changed')];
    }
  };
  return [...checks, ...nested()];
}

function sideChanges(
  before: RpcShape['payload'],
  after: RpcShape['payload'],
  path: readonly string[],
  reader: Reader,
): readonly Found[] {
  if (before === null && after === null) return [];
  if (before === null || after === null)
    return [
      breaking(
        path,
        before === null
          ? 'it now carries a value'
          : 'it no longer carries a value',
      ),
    ];
  return shapeChanges(before, after, path, reader);
}

function rpcChanges(before: RpcShape, after: RpcShape): readonly Found[] {
  if (before.kind !== after.kind)
    return [breaking([], `it changed from ${before.kind} to ${after.kind}`)];
  return [
    ...sideChanges(before.payload, after.payload, ['payload'], 'server'),
    ...sideChanges(before.success, after.success, ['success'], 'client'),
    ...shapeChanges(
      before.error ?? NO_ERRORS,
      after.error ?? NO_ERRORS,
      ['error'],
      'client',
    ),
  ];
}

/**
 * Every difference between two contract snapshots, for an older client of a
 * newer server.
 *
 * A new call, a new optional field, a new choice in a payload and
 * a choice removed from a success or an error are quiet; anything else is
 * breaking.
 */
export const diffContract = (
  before: ContractSnapshot,
  after: ContractSnapshot,
): readonly ContractChange[] =>
  [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .sort()
    .flatMap((rpc) => {
      const old = before[rpc];
      const now = after[rpc];
      const found: readonly Found[] =
        old === undefined
          ? [quiet([], 'a new call')]
          : now === undefined
            ? [breaking([], 'the call was removed')]
            : rpcChanges(old, now);
      return found.map((change) => ({ rpc, ...change }));
    });
