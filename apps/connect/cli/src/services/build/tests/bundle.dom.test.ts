import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { parseAst } from 'vite';
import { beforeAll, describe, expect, inject, it, vi } from 'vitest';
import { UI_PAGE } from '../contract/index.js';

interface Node {
  readonly type: string;
  readonly [key: string]: unknown;
}

const LOADS = new Set([
  'ImportDeclaration',
  'ImportExpression',
  'ExportAllDeclaration',
]);

const loadsIn = (root: Node): ReadonlyArray<string> => {
  const found: Array<string> = [];
  const pending: Array<unknown> = [root];
  while (pending.length > 0) {
    const node = pending.pop();
    if (node === null || typeof node !== 'object') continue;
    if (Array.isArray(node)) {
      pending.push(...node);
      continue;
    }
    const { type } = node as Node;
    if (
      LOADS.has(type) ||
      (type === 'ExportNamedDeclaration' && (node as Node)['source'] != null)
    )
      found.push(type);
    for (const value of Object.values(node)) pending.push(value);
  }
  return found;
};

const FETCHED_BESIDE =
  /new URL\(\s*[`'"](?!data:)[^`'"]*[`'"]\s*,\s*(?:``\+)?(?:import\.meta\.url|self\.location\.href)/;

const out = inject('bundle');

let code = '';

beforeAll(() => {
  code = readFileSync(join(out, 'ui.mjs'), 'utf8');
});

describe('a Plugin UI built for a Hub frame and a phone', () => {
  it('is one module that imports nothing', () => {
    expect(loadsIn(parseAst(code) as unknown as Node)).toEqual([]);
  });

  it('needs nothing beside it at runtime', () => {
    expect(FETCHED_BESIDE.test(code)).toBe(false);
    expect(code.includes('/assets/')).toBe(false);
  });

  it('has the page a phone opens, with its root, its styles and its module', () => {
    const page = new DOMParser().parseFromString(
      readFileSync(join(out, UI_PAGE), 'utf8'),
      'text/html',
    );
    expect(page.querySelectorAll('#root')).toHaveLength(1);
    expect(
      page.querySelector('link[rel="stylesheet"]')?.getAttribute('href'),
    ).toBe('ui.css');
    const script = page.querySelector('script[type="module"]');
    expect(script?.getAttribute('src')).toBe('ui.mjs');
    expect(script?.textContent).toBe('');
  });

  it('starts by itself and asks the frame around it for a port', async () => {
    document.body.innerHTML = '<div id="root"></div>';
    const told: Array<{
      readonly message: unknown;
      readonly origin: string;
      readonly ports: ReadonlyArray<unknown>;
    }> = [];
    const hub = {
      postMessage: (message: unknown, origin: string, ports?: Array<unknown>) =>
        void told.push({ message, origin, ports: ports ?? [] }),
    };
    vi.spyOn(window, 'parent', 'get').mockReturnValue(hub as unknown as Window);
    await import(/* @vite-ignore */ join(out, 'ui.mjs'));
    await vi.waitFor(() => expect(told.length).toBeGreaterThan(0), {
      timeout: 10_000,
    });
    const [first] = told;
    expect(first?.message).toEqual({ _tag: 'FrameConnect' });
    expect(first?.origin).toBe('*');
    expect(first?.ports).toHaveLength(1);
  }, 60_000);
});
