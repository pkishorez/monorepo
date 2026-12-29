import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  addFromFolder,
  addTodos,
  button,
  connectAi,
  connected,
  openTab,
  see,
  todo,
  todos,
  todosInAFolder,
  until,
  writeTodo,
} from '../shared/index.ts';

const MINE = 'My todos';
const SCREEN = 'src/ui/actor-todos/view/todos.tsx';
const CONTRACT = 'src/server/rpc/todos/contract/index.ts';
const SAID_TO_AI = 'Everything there is to do on this Computer, done or not.';

export default scenario(
  'Build an App in a folder, and change it while you use it',
  async (run) => {
    const { page, cloud } = await connected(run);
    const app = await todosInAFolder();
    const mine = todos(page, MINE);
    const title = mine.getByRole('heading', { level: 1 }).getByRole('button');
    const reload = mine.getByRole('button', { name: 'Reload' });
    const close = mine.getByRole('button', { name: 'Close' });
    try {
      await run.step('Add it from its folder, and open it', async () => {
        await addFromFolder(page, app.root, MINE);
        await see(
          page
            .getByRole('button', { name: /^My todos on / })
            .filter({ hasText: 'Local' }),
        );
        await openTab(page, MINE);
        await see(mine.getByText('Nothing to do'));
        await expect(title).toHaveText(MINE);
      });
      await run.step('Change its screen, and reload it', async () => {
        await app.change(SCREEN, 'Nothing to do', 'All done here');
        await title.click();
        await reload.click();
        await see(mine.getByText('All done here'));
        await writeTodo(page, 'Water the plants', MINE);
      });
      await run.step(
        'Break it, and what worked still runs beside why it failed',
        async () => {
          await app.change(CONTRACT, 'import', 'oops import');
          await title.click();
          await reload.click();
          await see(mine.getByText('The last good build is still in use'));
          await expect(mine.locator('pre')).toContainText('contract/index.ts');
          await close.click();
          await writeTodo(page, 'Feed the cat', MINE);
        },
      );
      await run.step('Mend it, and it has every todo', async () => {
        await app.change(CONTRACT, 'oops import', 'import');
        await app.change(CONTRACT, SAID_TO_AI, 'All of my own todos.');
        await title.click();
        await reload.click();
        await see(mine.getByText('Local · '));
        await until(async () => {
          const server = await mine.locator('body').textContent();
          return server?.includes('Build failed');
        }).toBe(false);
        await see(todo(page, 'Water the plants', MINE));
        await see(todo(page, 'Feed the cat', MINE));
      });
      await run.step('An AI uses it as it is now', async () => {
        const ai = await connectAi(page, cloud);
        await until(async () =>
          (await ai.tools()).map(({ description }) => description).join(),
        ).toContain('All of my own todos.');
        const tool = (await ai.tools()).find(({ description }) =>
          description?.includes('All of my own todos.'),
        );
        expect(JSON.stringify(await ai.use(tool?.name ?? '', {}))).toContain(
          'Feed the cat',
        );
      });
      await run.step('The Todos everyone has knows none of it', async () => {
        await openTab(page, 'Computers');
        await addTodos(page);
        await see(todos(page).getByText('Nothing to do'));
      });
      await run.step('Its folder goes away, and it still works', async () => {
        await app.remove();
        await openTab(page, MINE);
        await writeTodo(page, 'Call the vet', MINE);
        await title.click();
        await reload.click();
        await see(mine.getByText(/There is no App in .* any more/));
        await expect(button(page, MINE)).toBeVisible();
      });
    } finally {
      await app.remove().catch(() => {});
    }
  },
);
