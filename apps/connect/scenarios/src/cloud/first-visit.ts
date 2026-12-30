import { scenario } from '@kestack/workbench/scenario';
import {
  approve,
  seeComputerOnline,
  seeConnect,
  seeNoComputer,
  seeSignedInAs,
  seeSignedOut,
  signedOut,
  signIn,
} from '../shared/index.ts';
import type { Device } from '../shared/index.ts';

export const firstVisit = (device: Device) =>
  scenario(`First visit, on a ${device.name.toLowerCase()}`, async (run) => {
    const { page, person } = await signedOut(run, device);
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
  });
