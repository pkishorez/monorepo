import { describe, expect, it } from 'vitest';
import { cn } from '../index.ts';

/*
 * The cases that matter to the UI: a text role is a size, not a color,
 * so it survives a text color and loses to another size; and the class
 * given last wins.
 */

describe('cn', () => {
  it('keeps a text role beside a text color', () => {
    expect(cn('text-body', 'text-primary-foreground')).toBe(
      'text-body text-primary-foreground',
    );
  });

  it('lets a later text role or size replace a role', () => {
    expect(cn('text-body', 'text-title')).toBe('text-title');
    expect(cn('text-label', 'text-sm')).toBe('text-sm');
  });

  it('lets the class given last win', () => {
    expect(cn('h-11 px-5', 'px-8')).toBe('h-11 px-8');
    expect(cn('bg-primary', 'hover:bg-primary/90', 'bg-secondary')).toBe(
      'hover:bg-primary/90 bg-secondary',
    );
  });

  it('drops what is false or missing', () => {
    expect(cn('a', false, undefined, null, 'b')).toBe('a b');
  });
});
