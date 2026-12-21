import { describe, expect, it } from 'vitest';
import { publishingPlan } from '../index.ts';

const NOW = {
  'connect-server/for-app-server': '1.2',
  'connect-ui/for-app-ui': '1.0',
};

const CONNECT = { version: '2.0.0', provides: NOW };

const todos = (
  version: string,
  needs: { [contract: string]: string } = NOW,
  server = 'server',
) => ({
  id: 'todos',
  name: 'Todos',
  icon: 'check',
  description: 'What to do',
  version,
  needs,
  sha256: { 'server.mjs': server, 'ui.mjs': 'ui' },
});

const published = (...versions: ReadonlyArray<string>) => [
  { id: 'todos', versions: versions.map((version) => todos(version)) },
];

const planned = (
  built: ReadonlyArray<ReturnType<typeof todos>>,
  already = published(),
) => publishingPlan({ built, published: already, connect: CONNECT });

describe('publishing Apps', () => {
  it('uploads a version higher than the latest, whose needs Connect meets', () => {
    expect(planned([todos('1.1.0')], published('1.0.0', '0.9.0'))).toEqual([
      { _tag: 'Upload', id: 'todos', version: '1.1.0' },
    ]);
  });

  it('refuses a version or an id that could leave its folder', () => {
    expect(
      planned([todos('data'), todos('..')]).map(({ _tag }) => _tag),
    ).toEqual(['Refuse', 'Refuse']);
    expect(planned([{ ...todos('1.0.0'), id: '../todos' }])[0]?._tag).toBe(
      'Refuse',
    );
  });

  it('uploads the first version of a new App', () => {
    expect(planned([todos('0.0.1')])).toEqual([
      { _tag: 'Upload', id: 'todos', version: '0.0.1' },
    ]);
  });

  it('skips a version already published, as a version is never rewritten', () => {
    expect(planned([todos('1.0.0')], published('1.1.0', '1.0.0'))).toEqual([
      { _tag: 'Skip', id: 'todos', version: '1.0.0', changed: false },
    ]);
  });

  it('says when a version already published was built again with other files', () => {
    expect(planned([todos('1.0.0', NOW, 'other')], published('1.0.0'))).toEqual(
      [{ _tag: 'Skip', id: 'todos', version: '1.0.0', changed: true }],
    );
  });

  it('refuses a version that is not higher than the latest', () => {
    const [plan] = planned([todos('1.2.0')], published('1.10.0'));
    expect(plan).toMatchObject({ _tag: 'Refuse', version: '1.2.0' });
    expect(plan?._tag === 'Refuse' && plan.why).toContain('1.10.0');
  });

  it('refuses a version whose needs the latest Connect does not meet', () => {
    const [plan] = planned([
      todos('1.0.0', { ...NOW, 'connect-server/for-app-server': '1.5' }),
    ]);
    expect(plan).toMatchObject({ _tag: 'Refuse', version: '1.0.0' });
    expect(plan?._tag === 'Refuse' && plan.why).toContain('Connect 2.0.0');
  });

  it('refuses a need Connect does not answer at all', () => {
    expect(
      planned([todos('1.0.0', { ...NOW, 'connect-ui/for-files': '1.0' })]),
    ).toMatchObject([{ _tag: 'Refuse' }]);
  });

  it('refuses two App packages with one id', () => {
    expect(planned([todos('1.0.0'), todos('1.1.0')])).toMatchObject([
      { _tag: 'Refuse' },
      { _tag: 'Refuse' },
    ]);
  });
});
