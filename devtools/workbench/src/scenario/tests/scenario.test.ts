import type { Page } from 'playwright-core';
import { describe, expect, it } from 'vitest';
import { scenario } from '../index.ts';
import type { Run, ScenarioCall, ScenarioHost } from '../index.ts';

const page = { screenshot: async () => Buffer.from('') } as unknown as Page;

const played = async (play: (run: Run) => Promise<void>) => {
  const asked: Array<ScenarioCall> = [];
  const answer = (call: ScenarioCall) => {
    asked.push(call);
    if (call._tag === 'Start')
      return call.what.map((name) => ({ name, address: `https://${name}` }));
    if (call._tag === 'OpenBrowser')
      return { name: 'browser-1', engine: 'chromium', endpoint: 'ws://one' };
    return call._tag === 'ReadLog' ? `log of ${call.name}` : null;
  };
  const failed = await scenario('Shop', play)
    .playOn({
      pictures: '/pictures',
      ask: (async (call: ScenarioCall) => answer(call)) as ScenarioHost['ask'],
      join: async () => page,
    })
    .then(
      () => null,
      (error: Error) => error.message,
    );
  return { asked, failed };
};

describe('a Scenario', () => {
  it('starts one app or several, and reads what one printed', async () => {
    const { asked, failed } = await played(async (run) => {
      const [auth] = await run.start('auth', 'cloud');
      const agent = await run.start('agent');
      expect(auth.address).toBe('https://auth');
      expect(await agent.log()).toBe('log of agent');
      await run.start(agent);
    });
    expect(failed).toBeNull();
    expect(asked).toEqual([
      { _tag: 'Start', what: ['auth', 'cloud'] },
      { _tag: 'Start', what: ['agent'] },
      { _tag: 'ReadLog', name: 'agent' },
      { _tag: 'Start', what: ['agent'] },
    ]);
  });

  it('opens the browsers it asks for, and takes a picture of each after a step', async () => {
    const { asked } = await played(async (run) => {
      await run.step('Open the shop', async () => {
        await run.browser('web', { name: 'Laptop' });
        await run.browser('web', { kind: 'Safari' });
      });
    });
    expect(asked.slice(1, 3)).toEqual([
      { _tag: 'OpenBrowser', on: 'web', kind: 'Chrome' },
      { _tag: 'OpenBrowser', on: 'web', kind: 'Safari' },
    ]);
    expect(asked.at(-1)).toEqual({
      _tag: 'EndStep',
      problem: null,
      pictures: [
        { file: '1-1.png', browser: 'Laptop' },
        { file: '1-2.png', browser: null },
      ],
    });
  });

  it('stops at the step that fails, and says why', async () => {
    const { asked, failed } = await played(async (run) => {
      await run.step('Pay', () => Promise.reject(new Error('No button')));
      await run.step('Leave', async () => undefined);
    });
    expect(failed).toBe('No button');
    expect(asked).toEqual([
      { _tag: 'BeginStep', name: 'Pay' },
      { _tag: 'EndStep', problem: 'No button', pictures: [] },
    ]);
  });
});
