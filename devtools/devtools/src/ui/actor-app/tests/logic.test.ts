import { describe, expect, it } from 'vitest';
import { aloneOf, fakeAppAt } from '../logic/shared/index.js';

const tab = (name: string, url: string) => ({
  name,
  app: name,
  environment: 'default',
  url,
  origin: null,
  connectedAt: 0,
  leftAt: null,
});

const seen = (running: ReadonlyArray<string>) => {
  const data: Parameters<typeof aloneOf>[0]['data'] = {
    open: {
      value: {
        _tag: 'Success',
        value: {
          tabs: [
            tab('docs', 'http://localhost:14400/fakes/docs/'),
            tab('server', ''),
          ],
        },
        fetching: false,
        stale: false,
      },
    },
    known: {
      value: {
        _tag: 'Success',
        value: {
          running: running.map((id) => ({
            id,
            name: id,
            folder: `/code/${id}`,
            url: `http://localhost:14400/fakes/${id}/`,
          })),
          recent: [],
        },
        fetching: false,
        stale: false,
      },
    },
  };
  return { data };
};

describe('fakeAppAt', () => {
  it('finds no Fake App in an app that has no address', () => {
    expect(fakeAppAt('')).toBeNull();
  });
});

describe('aloneOf', () => {
  it('leaves out a tab its Fake App’s page lists, and only while it runs', () => {
    expect(aloneOf(seen(['docs'])).map(({ name }) => name)).toEqual(['server']);
    expect(aloneOf(seen([])).map(({ name }) => name)).toEqual([
      'docs',
      'server',
    ]);
  });
});
