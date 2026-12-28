import { readdirSync, readFileSync } from 'node:fs';
import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { MessageSchema, project, type AgentRecord } from '../index.ts';

const stored = new URL('./stored/', import.meta.url);
const isMessage = Schema.is(MessageSchema);

const NATIVE = { raw: 'record', asked: 'native', ended: 'native' } as const;
const KEPT = { raw: undefined, asked: 'question', ended: 'end' } as const;
const WRONG = [undefined, null, 7, {}, 'x'];

type Path = ReadonlyArray<string>;
type Node = Record<string, unknown>;

const pathsIn = (value: unknown, path: Path = []): ReadonlyArray<Path> =>
  typeof value !== 'object' || value === null || path.length > 6
    ? []
    : Object.entries(value)
        .slice(0, 40)
        .flatMap(([key, inner]) => [
          [...path, key],
          ...pathsIn(inner, [...path, key]),
        ]);

const withWrong = (native: unknown, path: Path, wrong: unknown): unknown => {
  const copy = structuredClone(native) as Node;
  const parent = path
    .slice(0, -1)
    .reduce<Node>((at, key) => at[key] as Node, copy);
  const last = path.at(-1) as string;
  if (wrong === undefined) delete parent[last];
  else parent[last] = wrong;
  return copy;
};

const problemsIn = (record: AgentRecord): ReadonlyArray<string> => {
  const { data } = record;
  if (data.type !== 'raw' && data.type !== 'asked' && data.type !== 'ended')
    return [];
  const key = NATIVE[data.type];
  const kept = KEPT[data.type];
  const native = (data as unknown as Node)[key];
  return pathsIn(native).flatMap((path) =>
    WRONG.flatMap((wrong) => {
      const changed = {
        ...record,
        data: { ...data, [key]: withWrong(native, path, wrong) },
      } as AgentRecord;
      const where = `${data.type} ${path.join('.')} = ${JSON.stringify(wrong)}`;
      try {
        const message = project({ id: '1', record: changed });
        if (message !== undefined && !isMessage(message)) return [where];
        return kept === undefined ||
          message?.parts.some((part) => part.type === kept)
          ? []
          : [`${where} lost its ${kept}`];
      } catch (error) {
        return [`${where} threw ${String(error)}`];
      }
    }),
  );
};

describe('a record with a wrong field still projects', () => {
  it.each(readdirSync(stored))('%s', (file) => {
    const lines = readFileSync(new URL(file, stored), 'utf8')
      .trim()
      .split('\n')
      .filter((line) => line.length < 12_000);
    expect(
      lines.flatMap((line) => problemsIn(JSON.parse(line) as AgentRecord)),
    ).toEqual([]);
  });
});
