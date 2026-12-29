import { describe, expect, it } from 'vitest';
import { cn } from '../index.ts';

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

  it('lets a corner role or another corner replace a role', () => {
    expect(cn('rounded-control', 'rounded-full')).toBe('rounded-full');
    expect(cn('rounded-inset', 'rounded-card')).toBe('rounded-card');
    expect(cn('rounded-surface', 'rounded-t-sheet')).toBe(
      'rounded-surface rounded-t-sheet',
    );
  });

  it('lets a later shadow replace an elevation', () => {
    expect(cn('shadow-popup', 'shadow-none')).toBe('shadow-none');
    expect(cn('shadow-sheet', 'shadow-popup')).toBe('shadow-popup');
  });

  it('drops what is false or missing', () => {
    expect(cn('a', false, undefined, null, 'b')).toBe('a b');
  });
});
