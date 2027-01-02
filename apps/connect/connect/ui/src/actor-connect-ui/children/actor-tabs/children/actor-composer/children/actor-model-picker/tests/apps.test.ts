import { expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { ModelPicker } from '../index.ts';
import { appsOnLine } from '../shared/index.ts';

const app = (id: string) => ({
  id,
  name: id,
  icon: 'box',
  description: '',
  released: null,
});

const MINI = {
  computerId: 'ada-mini',
  name: 'Ada-Mini',
  status: { _tag: 'Stopped' as const },
  serverSha256: 'connect-1',
  problem: null,
  lastHeardAt: '2026-01-01T00:00:00.000Z',
  apps: [],
};

const start = (without: ReadonlyArray<string>) =>
  Story.start(ModelPicker, {
    props: {
      account: {
        id: 'ada',
        email: 'ada@kestack.test',
        name: 'Ada',
        image: null,
      },
      connections: { connectServer: 'connect-1', computers: {} },
      computers: [MINI],
      computer: MINI,
      agents: [],
      agent: null,
      settings: null,
      isNew: true,
      apps: [app('todos'), app('library')],
      without,
      drawer: 'Apps',
    },
  });

it('says what is off, and keeps what is off of an App that is not there now', () => {
  start(['gone'])
    .send({ _tag: 'AppSwitched', app: 'todos', isOn: false })
    .emitted({ _tag: 'AppsPicked', without: ['gone', 'todos'] });
  start(['gone', 'todos'])
    .send({ _tag: 'AppSwitched', app: 'todos', isOn: true })
    .emitted({ _tag: 'AppsPicked', without: ['gone'] });
});

it('goes back to the model from the Apps, and closes from either', () => {
  start([])
    .send({ _tag: 'AppsClosed' })
    .emitted({ _tag: 'Shown', drawer: 'Model' });
  start([]).send({ _tag: 'Closed' }).emitted({ _tag: 'Shown', drawer: null });
});

it('counts the Apps that are there', () => {
  const apps = [app('todos'), app('library'), app('pulse')];
  const line = (...without: ReadonlyArray<string>) =>
    appsOnLine({ apps, without });
  expect(line()).toBe('All');
  expect(line('gone')).toBe('All');
  expect(line('todos', 'gone')).toBe('2 of 3');
  expect(line('todos', 'library', 'pulse')).toBe('None');
});
