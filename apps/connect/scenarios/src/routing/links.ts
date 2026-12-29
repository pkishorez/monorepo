import { scenario } from '@kestack/workbench/scenario';
import {
  addressNow,
  button,
  openLink,
  removeTodos,
  see,
  seeAddress,
  seeNoTab,
  todos,
  withPretendAgents,
} from '../shared/index.ts';
import { chatAboutMilk } from './chat-about-milk.ts';
import { PLACES, seePlace } from './places.ts';

const PHONE = { width: 390, height: 844 };

export default scenario('Links to every place', async (run) => {
  const { page, person, cloudUi, computer } = await withPretendAgents(run);
  const links = new Map<string, string>();
  const linkTo = (name: string) => links.get(name) ?? '';
  await run.step('Copy the address of every place', async () => {
    await chatAboutMilk(run, page, computer);
    for (const { name, open } of PLACES) {
      await open(page);
      await seePlace(page, name);
      links.set(name, addressNow(page));
    }
  });
  const phone = await run.browser(cloudUi, 'Phone');
  await phone.setViewportSize(PHONE);
  await run.step('Open one signed out, and be asked to sign in', async () => {
    await openLink(phone, linkTo('a todo'));
    await see(button(phone, 'Continue with Google'));
    await seeAddress(phone, linkTo('a todo'));
  });
  await run.step('Sign in, and be there', async () => {
    await button(phone, 'Continue with Google').click();
    await phone.getByRole('button', { name: person.email }).click();
    await seePlace(phone, 'a todo');
  });
  for (const { name, above } of PLACES)
    await run.step(`Open the link to ${name}, and go up`, async () => {
      await openLink(phone, linkTo(name));
      await seePlace(phone, name);
      if (above === name) return;
      await phone.goBack();
      await seePlace(phone, above);
    });
  await run.step('A link to nothing is the Computers', async () => {
    for (const nowhere of [
      '/nowhere/at/all',
      '/computers/gone',
      '/apps/gone',
      '/apps/gone/gone/Todos/milk',
    ]) {
      await openLink(phone, nowhere);
      await seePlace(phone, 'the Computers');
    }
  });
  await run.step('A link to a chat that is gone says so', async () => {
    await openLink(phone, linkTo('a chat').replace(/[^/]+$/, 'gone'));
    await see(phone.getByText(/^This chat isn’t on .+ any more\.$/));
    await phone.goBack();
    await seePlace(phone, 'the chats');
  });
  await run.step('A link to a todo that is gone says so', async () => {
    await openLink(phone, linkTo('a todo').replace(/milk$/, 'gone'));
    await see(todos(phone).getByText('This todo isn’t there any more.'));
    await phone.goBack();
    await seePlace(phone, 'an App');
  });
  await run.step('With the Computer off, links still open', async () => {
    await run.stop(computer);
    for (const name of ['a chat', 'a todo']) {
      await openLink(phone, linkTo(name));
      await seePlace(phone, name);
    }
    await run.start(computer);
  });
  await run.step(
    'Remove the App, and its links are the Computers',
    async () => {
      await removeTodos(page);
      await seeNoTab(phone, 'Todos');
      await seePlace(phone, 'the Computers');
      await openLink(phone, linkTo('a todo'));
      await seePlace(phone, 'the Computers');
    },
  );
});
