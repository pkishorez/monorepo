import { scenario } from '@kestack/workbench/scenario';
import { withPretendAgents } from '../shared/index.ts';
import { chatAboutMilk } from './chat-about-milk.ts';
import { PLACES, seePlace } from './places.ts';

export default scenario('Back, Forward and a reload', async (run) => {
  const { page, computer } = await withPretendAgents(run);
  await run.step('A chat with a todo in it', () =>
    chatAboutMilk(run, page, computer),
  );
  for (const { name, above, open } of PLACES) {
    await run.step(`Open ${name}, and it has its address`, async () => {
      await open(page);
      await seePlace(page, name);
    });
    if (above !== name)
      await run.step(`Back is ${above}, and Forward ${name}`, async () => {
        await page.goBack();
        await seePlace(page, above);
        await page.goForward();
        await seePlace(page, name);
      });
    await run.step(`A reload stays at ${name}`, async () => {
      await page.reload();
      await seePlace(page, name);
    });
  }
  await run.step('Back still works after all those reloads', async () => {
    await page.goBack();
    await seePlace(page, 'the Computers');
  });
});
