import { expect, it } from 'vitest';
import type { Computer } from '@kestack/connect-contracts/cloud/for-connect-server';
import { computersOf, stopComputer } from '../services/users/index.ts';
import { computerOf, startCloud } from './fixtures/cloud.ts';

const ONLINE = {
  _tag: 'Online',
  address: 'https://mac.trycloudflare.com',
  key: 'secret',
} as const;

const update = (
  name: string | null,
  said: Partial<Computer> = {},
  signIn?: string,
) =>
  computerOf(name, signIn).ask(({ connect }) =>
    connect.UpdateComputer({
      computerId: 'mac',
      name: 'MacBook',
      connectVersion: '1.4.0',
      status: ONLINE,
      ...said,
    }),
  );

it('answers only someone signed in', async () => {
  startCloud('1.4.0');
  expect(await update(null)).toMatchObject({
    failure: { _tag: 'Unauthenticated' },
  });
});

it('keeps how to reach each Computer, beside what its Launcher said', async () => {
  const cloud = startCloud('1.4.0');
  const { userId } = computerOf('ada');
  await computerOf('ada').ask(({ launcher }) =>
    launcher.CheckIn({
      computerId: 'mac',
      launcherVersion: '0.1.0',
      problem: 'Connect 1.5.0 did not download',
    }),
  );
  await update('ada');
  await update('ada', {
    computerId: 'linux',
    status: { _tag: 'Offline', why: 'No tunnel' },
  });
  await update('bob');
  expect(await cloud.run(computersOf(userId))).toMatchObject([
    {
      computerId: 'linux',
      launcher: null,
      connect: { status: { _tag: 'Offline', why: 'No tunnel' } },
    },
    {
      computerId: 'mac',
      launcher: { version: '0.1.0', problem: 'Connect 1.5.0 did not download' },
      connect: { name: 'MacBook', version: '1.4.0', status: ONLINE },
    },
  ]);
});

it('refuses a Computer that was stopped, and lets a new sign-in in', async () => {
  const cloud = startCloud('1.4.0');
  const { userId } = computerOf('ada');
  await update('ada');
  await cloud.run(stopComputer(userId, 'mac'));
  expect(await update('ada', { name: 'Back again' })).toMatchObject({
    failure: { _tag: 'Refused', why: expect.stringContaining('stopped') },
  });
  expect(await cloud.run(computersOf(userId))).toMatchObject([
    { connect: { name: 'MacBook' } },
  ]);
  expect(await update('ada', { name: 'Back again' }, 'again')).toMatchObject({
    _tag: 'Success',
  });
});
