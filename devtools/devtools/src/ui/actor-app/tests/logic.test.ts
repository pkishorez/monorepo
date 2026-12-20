import { describe, expect, it } from 'vitest';
import { besideName, fakeAppAt, openOf } from '../shared/index.js';

const tab = (name: string, url: string, leftAt: number | null = null) => ({
  name,
  app: 'docs',
  environment: 'default',
  url,
  origin: null,
  connectedAt: 0,
  leftAt,
});

describe('fakeAppAt', () => {
  it('finds no Fake App in an app that has no address', () => {
    expect(fakeAppAt('')).toBeNull();
  });

  it('finds the Fake App a page is served from, by its id', () => {
    expect(fakeAppAt('http://127.0.0.1:14400/fakes/docs/notes?x=1')).toBe(
      'docs',
    );
    expect(fakeAppAt('http://localhost:5173/')).toBeNull();
  });
});

describe('openOf', () => {
  it('leaves out the app a Fake App’s page shows beside its Panel, there or gone', () => {
    const open = openOf({
      data: {
        open: {
          value: {
            _tag: 'Success',
            value: {
              tabs: [
                tab('calm-otter', 'http://127.0.0.1:14400/fakes/docs/'),
                tab(besideName('docs'), 'http://127.0.0.1:14400/fakes/docs/'),
                tab(
                  besideName('docs'),
                  'http://127.0.0.1:14400/fakes/docs/notes',
                  1,
                ),
              ],
            },
            fetching: false,
            stale: false,
          },
        },
      },
    });
    expect(open.map(({ name }) => name)).toEqual(['calm-otter']);
  });
});
