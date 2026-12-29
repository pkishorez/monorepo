import { describe, expect, it } from 'vitest';
import { defineApp } from '../config.ts';

const valid = {
  id: 'app.example.notes',
  name: 'Notes',
  url: 'https://notes.example.app',
};

describe('defineApp', () => {
  it('hands back a valid config as it was given', () => {
    const full = { ...valid, mobile: { build: 3 }, desktop: { build: 1 } };
    expect(defineApp(valid)).toBe(valid);
    expect(defineApp(full)).toBe(full);
  });

  it.each([
    [{ id: 'Notes' }, /reverse domain/],
    [{ url: 'http://notes.example.app' }, /https/],
  ])('refuses %o', (change, message) => {
    expect(() => defineApp({ ...valid, ...change })).toThrow(message);
  });
});
