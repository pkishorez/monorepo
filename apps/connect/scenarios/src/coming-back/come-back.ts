import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  seeConnect,
  seeSavedForOffline,
  seeSignedInAs,
  signedIn,
  withAComputer,
} from '../shared/index.ts';
import type { Device } from '../shared/index.ts';

export const comeBack = (device: Device) =>
  scenario(
    {
      name: `Come back, on a ${device.name.toLowerCase()}`,
      about:
        'Reload it, leave and return, or open it with no network: it is there at once, with nothing to sign in to or download.',
      after: withAComputer,
    },
    async (run, { person, cloudUi }) => {
      const { page, downloaded } = await signedIn(run, device, cloudUi, person);
      const seeItOpen = async () => {
        await seeConnect(page);
        await seeSignedInAs(page, person);
        expect(downloaded).toHaveLength(1);
      };
      await run.step('Connect was downloaded once', seeItOpen);
      await run.step('Reload, and it opens', async () => {
        await page.reload();
        await seeItOpen();
      });
      await run.step('Leave, open it again, and it opens', async () => {
        await page.goto('about:blank');
        await page.goto(cloudUi.address ?? '');
        await seeItOpen();
      });
      await run.step('Open it with no network, and it opens', async () => {
        await seeSavedForOffline(page);
        await page.context().setOffline(true);
        await page.goto('about:blank');
        await page.goto(cloudUi.address ?? '');
        await seeItOpen();
      });
    },
  );
