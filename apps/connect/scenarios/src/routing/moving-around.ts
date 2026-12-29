import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  addressNow,
  button,
  onPhone,
  openAssistant,
  openLink,
  openTab,
  see,
  seeAddress,
  todos,
  withPretendAgents,
} from '../shared/index.ts';
import { chatAboutMilk } from './chat-about-milk.ts';
import { cardOf, MILK, seePlace } from './places.ts';

export default scenario('Moving around on a phone', async (run) => {
  const here = await withPretendAgents(run);
  const { page: laptop, computer } = here;
  await run.step('A chat with a todo in it', () =>
    chatAboutMilk(run, laptop, computer),
  );
  const chat = addressNow(laptop);
  const phone = await onPhone(run, here);
  await run.step('A tab opens again where it was left', async () => {
    await openAssistant(phone);
    await openLink(phone, chat);
    await seePlace(phone, 'a chat');
    await cardOf(phone, MILK).click();
    await seePlace(phone, 'a todo');
    await openAssistant(phone);
    await seePlace(phone, 'a chat');
    await seeAddress(phone, chat);
  });
  await run.step(
    'From a card, Back stays in the App, then goes up',
    async () => {
      await cardOf(phone, MILK).click();
      await seePlace(phone, 'a todo');
      await phone.goBack();
      await seePlace(phone, 'an App');
      await phone.goBack();
      await seePlace(phone, 'the Computers');
    },
  );
  await run.step('Forward retraces it', async () => {
    await phone.goForward();
    await seePlace(phone, 'an App');
    await phone.goForward();
    await seePlace(phone, 'a todo');
  });
  await run.step('The button on the screen goes up as Back does', async () => {
    await openLink(phone, chat);
    await seePlace(phone, 'a chat');
    await button(phone, 'Back to your chats').click();
    await seePlace(phone, 'the chats');
    await phone.goForward();
    await seePlace(phone, 'a chat');
    await phone.goBack();
    await seePlace(phone, 'the chats');
  });
  await run.step('Back closes a question first', async () => {
    await openTab(phone, 'Todos');
    await todos(phone)
      .getByRole('button', { name: `Delete ${MILK}` })
      .click();
    const asks = todos(phone).getByRole('dialog');
    await see(asks);
    await phone.goBack();
    await expect(asks).toHaveCount(0);
    await seePlace(phone, 'an App');
  });
  await run.step('What the laptop does never moves the phone', async () => {
    await openTab(laptop, 'Computers');
    await openTab(laptop, 'Todos');
    await seePlace(phone, 'an App');
  });
});
