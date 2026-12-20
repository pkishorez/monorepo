import { defineApp } from '@kestack/web-platform/config';
import { describe, expect, it } from 'vitest';
import { defineDesktop, desktopAppOf } from '../config.ts';

const valid = { build: 3, minBuild: 2 };

describe('defineDesktop', () => {
  it('hands back a valid config', () => {
    expect(defineDesktop(valid)).toEqual(valid);
  });

  it.each([
    [{ build: 0 }, /build/],
    [{ minBuild: 4 }, /minBuild/],
    [{ updateUrl: 'http://notes.example.app/download' }, /updateUrl/],
    [{ width: 0 }, /width/],
    [{ minHeight: 1.5 }, /minHeight/],
  ])('refuses %o', (change, message) => {
    expect(() => defineDesktop({ ...valid, ...change })).toThrow(message);
  });

  it('accepts its icon, window, permissions and category', () => {
    const full = {
      ...valid,
      icon: 'public/icon.icns',
      updateUrl: 'https://notes.example.app/download',
      width: 1400,
      height: 900,
      minWidth: 400,
      minHeight: 500,
      permissions: ['notifications'],
      category: 'public.app-category.productivity',
    };
    expect(defineDesktop(full)).toEqual(full);
  });
});

describe('desktopAppOf', () => {
  const app = {
    id: 'app.example.notes',
    name: 'Notes',
    url: 'https://notes.example.app',
  };

  it('gives the app with its desktop part', () => {
    const desktop = defineDesktop(valid);
    expect(desktopAppOf(defineApp({ ...app, desktop })).desktop).toBe(desktop);
  });

  it('refuses an app with no desktop part, or one not made by defineDesktop', () => {
    expect(() => desktopAppOf(defineApp(app))).toThrow(/defineDesktop/);
    expect(() => desktopAppOf(defineApp({ ...app, desktop: valid }))).toThrow(
      /defineDesktop/,
    );
  });
});
