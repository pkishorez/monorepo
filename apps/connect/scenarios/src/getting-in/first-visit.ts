import { scenario } from '@kestack/workbench/scenario';
import {
  appsRunning,
  approve,
  seeComputerOnline,
  seeConnect,
  seeNoComputer,
  seeSignedInAs,
  newPerson,
  openOn,
  seeSignedOut,
  signIn,
} from '../shared/index.ts';
import type { Device } from '../shared/index.ts';

export const firstVisit = (device: Device) =>
  scenario(
    {
      name: `First visit, on a ${device.name.toLowerCase()}`,
      about:
        'Sign in with Google, connect a first Computer, and Connect opens on it by itself.',
      after: appsRunning,
    },
    async (run, { cloudUi }) => {
      const person = newPerson();
      const page = await openOn(run, device, cloudUi);
      await run.step('Open Connect, signed out', () => seeSignedOut(page));
      await run.step(
        'Continue with Google, and be asked for a first Computer',
        async () => {
          await signIn(page, person);
          await seeNoComputer(page);
          await seeSignedInAs(page, person);
        },
      );
      const computer = await run.start('connect/launcher');
      await run.step(
        'Connect a Computer, and Connect opens on it by itself',
        async () => {
          await approve(page, computer);
          await seeConnect(page);
          await seeComputerOnline(page);
          await seeSignedInAs(page, person);
        },
      );
    },
  );
