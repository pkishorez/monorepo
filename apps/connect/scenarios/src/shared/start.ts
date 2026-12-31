import { setup } from '@kestack/workbench/scenario';
import type { Run, Started } from '@kestack/workbench/scenario';
import { approve } from './computer.ts';
import {
  seeComputerOnline,
  seeConnect,
  seeSignedOut,
  signOut,
} from './connect.ts';
import { LAPTOP, openOn } from './device.ts';
import type { Device } from './device.ts';
import { newPerson, signIn } from './person.ts';
import type { Person } from './person.ts';
import { downloadsOn } from './storage.ts';

export const appsRunning = setup(
  { id: 'apps-running', name: 'Start the apps' },
  async (run) => {
    const [auth, , cloudUi] = await run.start(
      'auth',
      'connect/cloud-server',
      'connect/cloud-ui',
    );
    return { auth, cloudUi };
  },
);

export const withAComputer = setup(
  {
    id: 'with-a-computer',
    name: 'Someone connects a Computer',
    after: appsRunning,
  },
  async (run, apps) => {
    const person = newPerson();
    const computer = await run.start('connect/launcher');
    const page = await openOn(run, LAPTOP, apps.cloudUi);
    await signIn(page, person);
    await approve(page, computer);
    await seeConnect(page);
    await signOut(page, person);
    await seeSignedOut(page);
    return { ...apps, person, computer };
  },
);

export const signedIn = async (
  run: Run,
  device: Device,
  website: Started,
  person: Person,
) => {
  const page = await openOn(run, device, website);
  const downloaded = downloadsOn(page);
  await run.step(`Sign in, on a ${device.name.toLowerCase()}`, async () => {
    await signIn(page, person);
    await seeConnect(page);
    await seeComputerOnline(page);
  });
  return { page, downloaded };
};
