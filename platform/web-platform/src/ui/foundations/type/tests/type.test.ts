import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TEXT_ROLES, renderTypeCss } from '../index.ts';

const onDisk = () =>
  readFileSync(new URL('../type.css', import.meta.url), 'utf8');

const sizeOf = (name: string) =>
  TEXT_ROLES.find((role) => role.name === name)!.size;

describe('type', () => {
  it('type.css is generated from the TypeScript; run `pnpm generate` when this fails', () => {
    expect(onDisk()).toBe(renderTypeCss());
  });

  it('names each role once', () => {
    const names = TEXT_ROLES.map((role) => role.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('sets nothing under 12px, and body at 16px', () => {
    for (const role of TEXT_ROLES) expect(role.size).toBeGreaterThanOrEqual(12);
    expect(sizeOf('body')).toBe(16);
  });
});
