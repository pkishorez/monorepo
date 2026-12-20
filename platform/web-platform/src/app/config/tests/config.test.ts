import { describe, expect, it } from 'vitest';
import { defineApp } from '../config.ts';

const valid = {
  id: 'app.example.notes',
  name: 'Notes',
  url: 'https://notes.example.app',
};

describe('defineApp', () => {
  it('hands back a valid config', () => {
    expect(defineApp(valid)).toBe(valid);
  });

  it('keeps the mobile and desktop parts as they were given', () => {
    const full = {
      ...valid,
      mobile: { build: 3, minBuild: 2 },
      desktop: { build: 1, minBuild: 1 },
    };
    expect(defineApp(full)).toBe(full);
  });

  it.each([
    [{ id: 'Notes' }, /reverse domain/],
    [{ url: 'http://notes.example.app' }, /https/],
  ])('refuses %o', (change, message) => {
    expect(() => defineApp({ ...valid, ...change })).toThrow(message);
  });
});
