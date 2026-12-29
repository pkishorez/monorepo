import { expect } from 'playwright/test';
import type { Page } from 'playwright-core';
import { scenario } from '@kestack/workbench/scenario';
import {
  addressNow,
  answerWith,
  button,
  onPhone,
  openAssistant,
  openLink,
  openTab,
  see,
  seeAddress,
  seeSaid,
  todos,
  toUse,
  until,
  withPretendAgents,
} from '../shared/index.ts';
import { chatAboutMilk } from './chat-about-milk.ts';
import { cardOf, MILK, seePlace } from './places.ts';

const KEYBOARD = 336;

const keyboard = (page: Page, isUp: boolean) =>
  page.evaluate(
    ([name, keyboardHeight]) =>
      dispatchEvent(Object.assign(new Event(name), { keyboardHeight })),
    [isUp ? 'keyboardWillShow' : 'keyboardWillHide', KEYBOARD] as const,
  );

const gapAboveKeyboard = async (page: Page) => {
  const field = await page.getByRole('textbox').last().boundingBox();
  const { height } = page.viewportSize() ?? { height: 0 };
  return field === null
    ? Number.NaN
    : height - KEYBOARD - (field.y + field.height);
};

const fromEnd = (page: Page) =>
  page
    .getByRole('log')
    .evaluate(({ scrollHeight, scrollTop, clientHeight }) =>
      Math.round(scrollHeight - scrollTop - clientHeight),
    );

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
  await run.step('A long chat is still at its end after an App', async () => {
    for (const nth of [1, 2, 3, 4]) {
      await answerWith(laptop, `Once more, ${nth}`);
      await seeSaid(laptop, `You said: Once more, ${nth}`);
      await answerWith(laptop, toUse('show_todos', { todoIds: ['milk'] }));
      await see(cardOf(laptop, MILK));
    }
    await openLink(phone, chat);
    await seeSaid(phone, 'You said: Once more, 4');
    await until(() => fromEnd(phone)).toBe(0);
    await cardOf(phone, MILK).click();
    await seePlace(phone, 'a todo');
    await openAssistant(phone);
    await seePlace(phone, 'a chat');
    await until(() => fromEnd(phone)).toBe(0);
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
  await run.step(
    'What is typed into sits right above the keyboard',
    async () => {
      await keyboard(phone, true);
      await until(() => gapAboveKeyboard(phone)).toBeGreaterThanOrEqual(0);
      await until(() => gapAboveKeyboard(phone)).toBeLessThan(80);
      await keyboard(phone, false);
      await openTab(phone, 'Todos');
      await keyboard(phone, true);
      await until(async () => {
        const app = await phone.locator('iframe[title=Todos]').boundingBox();
        return app === null ? null : app.y + app.height;
      }).toBe((phone.viewportSize()?.height ?? 0) - KEYBOARD);
      await keyboard(phone, false);
    },
  );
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
