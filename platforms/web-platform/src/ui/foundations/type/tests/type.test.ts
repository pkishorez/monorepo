import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TEXT_ROLES, renderTypeCss } from '../index.ts';

/*
 * The TypeScript is the source and `type.css` is made from it. The scale
 * keeps the rules the roles were chosen by: nothing under 12px, body at
 * 16px, sizes rising in order (the bar holds body’s size, heavier), line
 * heights tightening from body up (the smaller roles are dense on
 * purpose), and a title well above the lede.
 */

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

  it('rises in size, or holds it for a heavier role', () => {
    TEXT_ROLES.slice(1).forEach((role, index) => {
      const before = TEXT_ROLES[index]!;
      if (role.size === before.size)
        expect(role.weight).not.toBe(before.weight);
      else expect(role.size).toBeGreaterThan(before.size);
    });
  });

  it('tightens line height from body up', () => {
    const fromBody = TEXT_ROLES.slice(
      TEXT_ROLES.findIndex((role) => role.name === 'body'),
    );
    const ratios = fromBody.map((role) => role.leading / role.size);
    ratios.slice(1).forEach((ratio, index) => {
      expect(ratio).toBeLessThan(ratios[index]!);
    });
  });

  it('puts a title at least 1.75 times the lede', () => {
    expect(sizeOf('title') / sizeOf('lede')).toBeGreaterThanOrEqual(1.75);
  });
});
