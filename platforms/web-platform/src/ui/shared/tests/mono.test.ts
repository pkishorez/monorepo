import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * Monospace is for code alone: a command to copy, a log, code in
 * Markdown. Names, paths, hashes, versions and tool calls are set in the
 * sans, told apart by weight, color and fixed-width digits. No component
 * or block in the new UI sets one in `font-mono`; Kbd draws its keys in
 * the sans too.
 */

const UI = new URL('../../', import.meta.url);

const files = (): ReadonlyArray<string> =>
  readdirSync(UI, { recursive: true, encoding: 'utf8' }).filter(
    (path) =>
      /\.(ts|tsx)$/.test(path) &&
      (path.startsWith('components/') || path.startsWith('blocks/')) &&
      !path.includes('/tests/'),
  );

describe('monospace', () => {
  it('is never set by a component or a block', () => {
    const offenders = files().filter((path) =>
      readFileSync(new URL(path, UI), 'utf8').includes('font-mono'),
    );
    expect(offenders).toEqual([]);
  });
});
