import { expect, it } from 'vitest';
import type { CheckIn } from '@kestack/connect-contracts/cloud/for-launcher';
import { computersOf, stopComputer } from '../services/users/index.ts';
import { CLOUD, computerOf, startCloud } from './fixtures/cloud.ts';

const checkIn = (
  name: string | null,
  said: Partial<CheckIn> = {},
  signIn?: string,
) =>
  computerOf(name, signIn).ask(({ launcher }) =>
    launcher.CheckIn({
      computerId: 'mac',
      launcherVersion: '0.1.0',
      problem: null,
      ...said,
    }),
  );

it('gives a new User the newest Connect', async () => {
  startCloud('1.4.0', '1.3.0');
  expect(await checkIn('ada')).toMatchObject({
    success: {
      _tag: 'Run',
      launcher: '1.0',
      connect: {
        version: '1.4.0',
        url: `${CLOUD}/releases/connect/1.4.0/connect-server.mjs`,
        sha256: '1.4.0',
      },
    },
  });
});

it('keeps a User on their version when a newer one comes out', async () => {
  const cloud = startCloud('1.4.0');
  await checkIn('ada');
  cloud.publish('1.5.0', '1.4.0');
  expect(await checkIn('ada')).toMatchObject({
    success: { connect: { version: '1.4.0' } },
  });
  expect(await checkIn('bob')).toMatchObject({
    success: { connect: { version: '1.5.0' } },
  });
});

it('gives two Computers that check in at once the same version', async () => {
  startCloud('1.4.0');
  const both = await Promise.all([
    checkIn('ada'),
    checkIn('ada', { computerId: 'linux' }),
  ]);
  expect(both.map((one) => one._tag)).toEqual(['Success', 'Success']);
});

it('gives the newest Connect when the version a User chose is gone', async () => {
  const cloud = startCloud('1.4.0');
  await checkIn('ada');
  cloud.publish('1.5.0');
  expect(await checkIn('ada')).toMatchObject({
    success: { connect: { version: '1.5.0' } },
  });
});

it('answers only someone signed in', async () => {
  startCloud('1.4.0');
  expect(await checkIn(null)).toMatchObject({
    failure: { _tag: 'Unauthenticated' },
  });
});

it("keeps the Launcher's problem until it says there is none", async () => {
  const cloud = startCloud('1.4.0');
  const { userId } = computerOf('ada');
  await checkIn('ada', { problem: 'No room on disk' });
  await checkIn('bob');
  expect(await cloud.run(computersOf(userId))).toMatchObject([
    {
      computerId: 'mac',
      launcher: { version: '0.1.0', problem: 'No room on disk' },
      connect: null,
      lastHeardAt: expect.any(String) as string,
      stop: null,
    },
  ]);
  await checkIn('ada');
  expect(await cloud.run(computersOf(userId))).toMatchObject([
    { launcher: { problem: null } },
  ]);
});

it('tells a Computer it stopped, until it signs in again', async () => {
  const cloud = startCloud('1.4.0');
  const { userId } = computerOf('ada');
  await checkIn('ada');
  await cloud.run(stopComputer(userId, 'mac'));
  expect(await cloud.run(computersOf(userId))).toMatchObject([
    { stop: { _tag: 'Asked', signInId: expect.any(String) as string } },
  ]);
  expect(await checkIn('ada', { problem: 'still here' })).toMatchObject({
    success: { _tag: 'Stop' },
  });
  expect(await cloud.run(computersOf(userId))).toMatchObject([
    {
      launcher: { problem: null },
      stop: { _tag: 'Heard', heardAt: expect.any(String) as string },
    },
  ]);
  expect(await checkIn('ada', {}, 'again')).toMatchObject({
    success: { _tag: 'Run' },
  });
  expect(await cloud.run(computersOf(userId))).toMatchObject([{ stop: null }]);
});
