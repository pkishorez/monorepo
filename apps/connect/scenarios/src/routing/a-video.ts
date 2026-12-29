import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  addButtons,
  addressNow,
  button,
  connected,
  onPhone,
  openLink,
  openTab,
  see,
  seeAddress,
} from '../shared/index.ts';

const LINK = 'https://youtu.be/kestacktest';
const VIDEO = /^\/apps\/library\/[^/]+\/Videos\/[^/]+$/;

export default scenario('A video has an address', async (run) => {
  const here = await connected(run);
  const { page } = here;
  const libraryOn = (on: typeof page) =>
    on.frameLocator('iframe[title="Library"]');
  const row = (on: typeof page) =>
    libraryOn(on).getByRole('list', { name: 'Videos' }).getByRole('button');
  const back = (on: typeof page) =>
    libraryOn(on).getByRole('button', {
      name: /^(Close|Back to the Library)$/,
    });
  await run.step('Add a video to Library', async () => {
    await addButtons(page).click();
    await button(page, 'Add Library').click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await openTab(page, 'Library');
    await libraryOn(page)
      .getByRole('button', { name: 'Add', exact: true })
      .click();
    await libraryOn(page).getByRole('textbox').fill(LINK);
    await libraryOn(page).getByRole('button', { name: 'Add video' }).click();
    await see(row(page).first());
    await seeAddress(page, '/apps/library');
  });
  await run.step('Open it, and the address is the video’s', async () => {
    await row(page).first().click();
    await see(back(page));
    await seeAddress(page, VIDEO);
  });
  await run.step('Back is the list, and Forward the video', async () => {
    await page.goBack();
    await expect(back(page)).toHaveCount(0);
    await seeAddress(page, '/apps/library');
    await page.goForward();
    await see(back(page));
    await seeAddress(page, VIDEO);
  });
  await run.step('A reload stays at the video', async () => {
    await page.reload();
    await see(back(page));
    await seeAddress(page, VIDEO);
  });
  const phone = await onPhone(run, here);
  await run.step('Its link opens it on the phone', async () => {
    await openLink(phone, addressNow(page));
    await see(back(phone));
    await back(phone).click();
    await expect(back(phone)).toHaveCount(0);
    await seeAddress(phone, '/apps/library');
  });
});
