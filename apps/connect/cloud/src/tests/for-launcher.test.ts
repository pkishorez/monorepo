import { expect, it } from 'vitest';
import type { ComputerReport } from '@kestack/connect-contracts/cloud/for-launcher';
import { computersOf, removeComputer } from '../services/users/index.ts';
import { CLOUD, launcherOf, startCloud } from './fixtures/cloud.ts';

const expectedBy = (name: string | null) =>
  launcherOf(name).ask((cloud) => cloud.GetExpectedVersions());

const report = (name: string | null, said: Partial<ComputerReport> = {}) =>
  launcherOf(name).ask((cloud) =>
    cloud.ReportComputer({
      id: 'mac',
      name: 'MacBook',
      launcherVersion: '0.1.0',
      connect: { version: '1.4.0', status: 'Running', why: null },
      ...said,
    }),
  );

it('gives a new User the newest Connect', async () => {
  startCloud('1.4.0', '1.3.0');
  expect(await expectedBy('ada')).toMatchObject({
    success: {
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
  await expectedBy('ada');
  cloud.publish('1.5.0', '1.4.0');
  expect(await expectedBy('ada')).toMatchObject({
    success: { connect: { version: '1.4.0' } },
  });
  expect(await expectedBy('bob')).toMatchObject({
    success: { connect: { version: '1.5.0' } },
  });
});

it('gives two Computers that ask at once the same version', async () => {
  startCloud('1.4.0');
  const both = await Promise.all([expectedBy('ada'), expectedBy('ada')]);
  expect(both.map((one) => one._tag)).toEqual(['Success', 'Success']);
});

it('gives the newest Connect when the version a User chose is gone', async () => {
  const cloud = startCloud('1.4.0');
  await expectedBy('ada');
  cloud.publish('1.5.0');
  expect(await expectedBy('ada')).toMatchObject({
    success: { connect: { version: '1.5.0' } },
  });
});

it('answers only someone signed in', async () => {
  startCloud('1.4.0');
  expect(await expectedBy(null)).toMatchObject({
    failure: { _tag: 'Unauthenticated' },
  });
  expect(await report(null)).toMatchObject({
    failure: { _tag: 'Unauthenticated' },
  });
});

it('keeps what each Computer last said, for its own User', async () => {
  const cloud = startCloud('1.4.0');
  const { userId } = launcherOf('ada');
  await report('ada');
  await report('ada', {
    name: "Ada's MacBook",
    connect: { version: '1.4.0', status: 'Failed', why: 'No room on disk' },
  });
  await report('ada', { id: 'linux' });
  await report('bob');
  expect(await cloud.run(computersOf(userId))).toMatchObject([
    { computerId: 'linux', status: 'Running' },
    {
      computerId: 'mac',
      name: "Ada's MacBook",
      launcherVersion: '0.1.0',
      connectVersion: '1.4.0',
      status: 'Failed',
      why: 'No room on disk',
      lastHeardAt: expect.any(String) as string,
      removedAt: null,
    },
  ]);
});

it('refuses a Computer that was removed, and keeps it removed', async () => {
  const cloud = startCloud('1.4.0');
  const { userId } = launcherOf('ada');
  await report('ada');
  await cloud.run(removeComputer(userId, 'mac'));
  expect(await report('ada', { name: 'Back again' })).toMatchObject({
    failure: {
      _tag: 'Refused',
      why: 'This computer was removed from Connect',
    },
  });
  expect(await cloud.run(computersOf(userId))).toMatchObject([
    { name: 'MacBook', removedAt: expect.any(String) as string },
  ]);
});
