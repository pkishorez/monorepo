import { join } from 'node:path';
import { type Browser, chromium } from 'playwright-core';
import { afterAll, afterEach, beforeAll, it } from 'vitest';
import { DEV, GRACE, type Stack, startStack } from './stack.ts';
import {
  addApp,
  approveSignIn,
  askInChat,
  type Computer,
  dontSee,
  openHub,
  see,
  signInAs,
  startComputer,
  tap,
  turnOnAgents,
} from './steps.ts';

let stack: Stack;
let browser: Browser;
let mac: Computer | undefined;
let failed = false;

beforeAll(async () => {
  stack = await startStack();
  browser = await chromium.launch({ channel: 'chrome' });
});

afterEach(async ({ task }) => {
  if (task.result?.state !== 'fail') return;
  failed = true;
  const pages = browser.contexts().flatMap((context) => context.pages());
  for (const [at, page] of pages.entries())
    await page.screenshot({ path: join(stack.home, `failed-${at}.png`) });
  console.log(`Screenshots are in ${stack.home}. The Computer said:`);
  console.log(mac?.log().split('\n').slice(-30).join('\n'));
});

afterAll(async () => {
  await mac?.stop();
  await browser?.close();
  await stack?.close({ keep: failed });
});

it('keeps a to-do on a Computer through a restart', async () => {
  const dev = await signInAs(stack, browser, DEV);
  await see(dev, 'Connect your first Computer');

  mac = startComputer(stack, 'mac');
  await approveSignIn(dev, mac);

  await openHub(dev);
  await see(dev, 'Testing mac');
  await addApp(dev, 'Todos');
  await turnOnAgents(dev, 'Testing mac');

  await openHub(dev);
  await tap(dev, 'Todos');
  await askInChat(dev, 'Todos', 'call add_todo {"title":"Buy milk"}');
  await see(dev, 'Done: add_todo');
  await tap(dev, 'Close');
  await see(dev, 'Buy milk');

  await mac.restart();
  await openHub(dev);
  await see(dev, 'Buy milk');
});

it('shows another User none of the first User’s Computers', async () => {
  const grace = await signInAs(stack, browser, GRACE);
  await see(grace, 'Connect your first Computer');
  await dontSee(grace, 'Testing mac');
});
