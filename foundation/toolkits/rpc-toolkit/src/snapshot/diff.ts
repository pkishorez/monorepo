import type { SnapshotType } from '@kestack/std-toolkit/eschema';
import type { ContractSnapshot, RpcShape } from './document.ts';

/**
 * One difference between two contract snapshots.
 *
 * It is `quiet` when an older and a newer side still understand each other
 * both ways, and `breaking` otherwise.
 */
export interface ContractChange {
  readonly impact: 'quiet' | 'breaking';
  readonly rpc: string;
  readonly path: readonly string[];
  readonly reason: string;
}

type Found = Omit<ContractChange, 'rpc'>;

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
    return shapeChanges(old.type, now.type, at);
  });
}

function unionChanges(
  before: Extract<SnapshotType, { type: 'union' }>,
  after: Extract<SnapshotType, { type: 'union' }>,
  path: readonly string[],
): readonly Found[] {
  const prior = new Map(
    before.members.map((member) => [tagOf(member), member]),
  );
  const next = new Map(after.members.map((member) => [tagOf(member), member]));
  const openness =
    before.open === after.open
      ? []
      : after.open
        ? [quiet(path, 'the union is now open')]
        : [breaking(path, 'the union is no longer open')];
  return [
    ...openness,
    ...[...new Set([...prior.keys(), ...next.keys()])].flatMap((key) => {
      const old = prior.get(key);
      const now = next.get(key);
      const at = [...path, key];
      if (old === undefined)
        return after.open
          ? [quiet(at, 'a new member of an open union')]
          : [breaking(at, 'a new member of a closed union')];
      if (now === undefined) return [breaking(at, 'a member was removed')];
      return shapeChanges(old, now, at);
    }),
  ];
}

function shapeChanges(
  before: SnapshotType,
  after: SnapshotType,
  path: readonly string[],
): readonly Found[] {
  if (same(before, after)) return [];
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
        return structChanges(before, after as typeof before, path);
      case 'union':
        return unionChanges(before, after as typeof before, path);
      case 'array':
        return shapeChanges(before.element, (after as typeof before).element, [
          ...path,
          '[]',
        ]);
      case 'record':
        return shapeChanges(before.value, (after as typeof before).value, [
          ...path,
          '{}',
        ]);
      case 'recursive':
        return shapeChanges(before.body, (after as typeof before).body, path);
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
  return shapeChanges(before, after, path);
}

function rpcChanges(before: RpcShape, after: RpcShape): readonly Found[] {
  if (before.kind !== after.kind)
    return [breaking([], `it changed from ${before.kind} to ${after.kind}`)];
  return [
    ...sideChanges(before.payload, after.payload, ['payload']),
    ...sideChanges(before.success, after.success, ['success']),
    ...(same(before.error, after.error)
      ? []
      : [breaking(['error'], 'its errors changed')]),
  ];
}

/**
 * Every difference between two contract snapshots, by the wire's rules: a new
 * call, a new optional field in a payload or success, or a new member of an
 * open union is quiet; anything else is breaking.
 */
export const diffContract = (
  before: ContractSnapshot,
  after: ContractSnapshot,
): readonly ContractChange[] =>
  [...new Set([...Object.keys(before.rpcs), ...Object.keys(after.rpcs)])]
    .sort()
    .flatMap((rpc) => {
      const old = before.rpcs[rpc];
      const now = after.rpcs[rpc];
      const found: readonly Found[] =
        old === undefined
          ? [quiet([], 'a new call')]
          : now === undefined
            ? [breaking([], 'the call was removed')]
            : rpcChanges(old, now);
      return found.map((change) => ({ rpc, ...change }));
    });

/** One line per change, such as `breaking  Call payload.input: a field was removed`. */
export const renderContractChanges = (
  changes: readonly ContractChange[],
): string =>
  changes
    .map(
      ({ impact, rpc, path, reason }) =>
        `${impact.padEnd(8)}  ${[rpc, path.join('.')].filter(Boolean).join(' ')}: ${reason}`,
    )
    .join('\n');
