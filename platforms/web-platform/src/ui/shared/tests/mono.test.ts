import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const UI = new URL('../../', import.meta.url);

const files = (): ReadonlyArray<string> =>
  readdirSync(UI, { recursive: true, encoding: 'utf8' }).filter(
    (path) =>
      /\.(ts|tsx)$/.test(path) &&
      (path.startsWith('components/') || path.startsWith('blocks/')) &&
      !path.startsWith('blocks/code/') &&
      !path.includes('/tests/'),
  );

describe('monospace', () => {
  it('is set by no component or block but Code', () => {
    const offenders = files().filter((path) =>
      readFileSync(new URL(path, UI), 'utf8').includes('font-mono'),
    );
    expect(offenders).toEqual([]);
  });
});
