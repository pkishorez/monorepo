import { defineApp } from '@kestack/web-platform/config';
import { describe, expect, it } from 'vitest';
import { defineMobile, mobileAppOf } from '../config.ts';

const valid = { build: 3, minBuild: 2 };

describe('defineMobile', () => {
  it('hands back a valid config', () => {
    expect(defineMobile(valid)).toEqual(valid);
  });

  it.each([
    [{ build: 0 }, /build/],
    [{ minBuild: 4 }, /minBuild/],
    [{ updateUrl: 'http://notes.example.app/download' }, /updateUrl/],
    [{ pages: '../web' }, /pages/],
    [{ pages: '/srv/web' }, /pages/],
    [{ allowNavigation: ['https://auth.example.app'] }, /host/],
  ])('refuses %o', (change, message) => {
    expect(() => defineMobile({ ...valid, ...change })).toThrow(message);
  });

  it('accepts its own pages and the hosts it may go to', () => {
    const own = {
      ...valid,
      pages: 'web',
      allowNavigation: ['auth.example.app', '*.example.app'],
    };
    expect(defineMobile(own)).toEqual(own);
  });
});

describe('mobileAppOf', () => {
  const app = {
    id: 'app.example.notes',
    name: 'Notes',
    url: 'https://notes.example.app',
  };

  it('gives the app with its mobile part', () => {
    const mobile = defineMobile(valid);
    expect(mobileAppOf(defineApp({ ...app, mobile })).mobile).toBe(mobile);
  });

  it('refuses an app with no mobile part, or one not made by defineMobile', () => {
    expect(() => mobileAppOf(defineApp(app))).toThrow(/defineMobile/);
    expect(() => mobileAppOf(defineApp({ ...app, mobile: valid }))).toThrow(
      /defineMobile/,
    );
  });
});
