import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  connected,
  seeConnect,
  seeSavedForOffline,
  seeSignedInAs,
} from '../shared/index.ts';
import type { Device } from '../shared/index.ts';

export const comeBack = (device: Device) =>
  scenario(`Come back, on a ${device.name.toLowerCase()}`, async (run) => {
    const { page, person, cloudUi, downloaded } = await connected(run, device);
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
  });
