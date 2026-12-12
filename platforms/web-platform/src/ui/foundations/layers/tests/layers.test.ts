import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LAYERS, renderLayersCss } from '../index.ts';

const onDisk = () =>
  readFileSync(new URL('../layers.css', import.meta.url), 'utf8');

const UI = new URL('../../../', import.meta.url);

const files = (): ReadonlyArray<string> =>
  readdirSync(UI, { recursive: true, encoding: 'utf8' }).filter(
    (path) =>
      /\.(ts|tsx|css)$/.test(path) &&
      !path.startsWith('foundations/layers/') &&
      !path.includes('/tests/'),
  );

const RAW = /(?<![\w-])-?z-(?:\d|\[|\()|z-index|zIndex/;

describe('layers', () => {
  it('layers.css is generated from the TypeScript; run `pnpm generate` when this fails', () => {
    expect(onDisk()).toBe(renderLayersCss());
  });

  it('starts at the page and rises in the order listed', () => {
    const steps = LAYERS.map((layer) => layer.z);
    expect(steps[0]).toBe(0);
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    expect(new Set(steps).size).toBe(steps.length);
  });

  it('is the only place in the new UI that sets a z-index', () => {
    const offenders = files().filter((path) =>
      RAW.test(readFileSync(new URL(path, UI), 'utf8')),
    );
    expect(offenders).toEqual([]);
  });
});
