import type { Run } from '@kestack/workbench/scenario';
import { approve } from './computer.ts';
import { seeComputerOnline, seeConnect } from './connect.ts';
import { openOn } from './device.ts';
import type { Device } from './device.ts';
import { newPerson, signIn } from './person.ts';
import { downloadsOn } from './storage.ts';

export const signedOut = async (
  run: Run,
  device: Device,
  website = 'connect/cloud-ui',
) => {
  const [auth, , cloudUi] = await run.start(
    'auth',
    'connect/cloud-server',
    website,
  );
  const page = await openOn(run, device, cloudUi);
  return { auth, cloudUi, page, person: newPerson() };
};

export const connected = async (run: Run, device: Device, website?: string) => {
  const here = await signedOut(run, device, website);
  const computer = await run.start('connect/launcher');
  const downloaded = downloadsOn(here.page);
  await run.step('Sign in, and connect a Computer', async () => {
    await signIn(here.page, here.person);
    await approve(here.page, computer);
    await seeConnect(here.page);
    await seeComputerOnline(here.page);
  });
  return { ...here, downloaded };
};
