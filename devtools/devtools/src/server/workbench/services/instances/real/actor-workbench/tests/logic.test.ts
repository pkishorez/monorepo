import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { Workbench } from '../index.js';
import type { Plan } from '../index.js';

const plan: Plan = {
  app: 'shop/api',
  project: 'shop',
  worktree: '/shop',
  folder: '/shop/api',
  log: '/shop/.workbench/api/log',
  build: null,
  rebuild: false,
  play: null,
  run: { _tag: 'Command', command: 'run', env: {} },
  env: {},
  secrets: {},
  address: null,
  placeName: 'api.main.shop',
  webApp: null,
  uses: [],
  waitsFor: [],
};

it('holds one Instance for a folder until it is forgotten', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.map(Story.make(Workbench), (s) => {
        s.send({ _tag: 'Opened', folder: '/a', plan })
          .send({ _tag: 'Opened', folder: '/a', plan: { ...plan } })
          .send({ _tag: 'Opened', folder: '/b', plan });
        expect(s.model.instances.map(({ folder }) => folder)).toEqual([
          '/a',
          '/b',
        ]);
        s.send({ _tag: 'Forgotten', folder: '/a' });
        expect(Object.keys(s.children.instances ?? {})).toHaveLength(1);
      }),
    ),
  ));
