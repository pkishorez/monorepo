import { type ChildProcess, spawn } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser, Frame, Locator, Page } from 'playwright-core';
import { fromSource } from './source.ts';
import type { Person, Stack } from './stack.ts';

const COMPUTER = fileURLToPath(new URL('computer.ts', import.meta.url));
const WAIT = 90_000;

export interface User {
  readonly person: Person;
  readonly page: Page;
  readonly hub: string;
  readonly errors: Array<string>;
}

export const signInAs = async (
  stack: Stack,
  browser: Browser,
  person: Person,
): Promise<User> => {
  const { cookies } = await stack.signIn(person);
  const context = await browser.newContext();
  await context.addCookies([...cookies]);
  const page = await context.newPage();
  const errors: Array<string> = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto(stack.connectUrl);
  return { person, page, hub: stack.connectUrl, errors };
};

const until = async <A>(what: string, found: () => Promise<A | undefined>) => {
  const end = Date.now() + WAIT;
  while (Date.now() < end) {
    const value = await found().catch(() => undefined);
    if (value !== undefined) return value;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Gave up waiting for ${what}`);
};

const ROLES = [
  'button',
  'switch',
  'tab',
  'option',
  'menuitem',
  'link',
] as const;

const visible = async (target: Locator) =>
  (await target.filter({ visible: true }).count()) > 0;

const textIn = (frame: Frame, text: string) => frame.getByText(text);

const controlIn = (frame: Frame | Locator, name: string) =>
  ROLES.map((role) => frame.getByRole(role, { name, exact: true })).reduce(
    (all, one) => all.or(one),
  );

const showing = (user: User, what: string, find: (frame: Frame) => Locator) =>
  until(`${what} on ${user.person.name}'s screen`, async () => {
    for (const frame of user.page.frames())
      if (await visible(find(frame)))
        return find(frame).filter({ visible: true }).first();
    return undefined;
  }).catch(async (cause: Error) => {
    const screens = await Promise.all(
      user.page.frames().map((frame) => frame.locator('body').ariaSnapshot()),
    );
    const said = user.errors.slice(-5).join('\n');
    throw new Error(
      `${cause.message}. It shows:\n${screens.join('\n')}\nIts last errors:\n${said}`,
    );
  });

export const see = async (user: User, text: string) => {
  await showing(user, `"${text}"`, (frame) => textIn(frame, text));
};

export const dontSee = async (user: User, text: string) => {
  await user.page.waitForLoadState('networkidle');
  for (const frame of user.page.frames())
    if (await visible(textIn(frame, text)))
      throw new Error(`${user.person.name} sees "${text}"`);
};

export const tap = async (
  user: User,
  name: string,
  options: { readonly in?: string } = {},
) => {
  const inside = options.in;
  const control = await showing(user, `a control "${name}"`, (frame) =>
    controlIn(
      inside === undefined
        ? frame
        : frame.getByRole('region', { name: inside, exact: true }),
      name,
    ),
  );
  await control.click();
};

export const type = async (user: User, into: string, text: string) => {
  const field = await showing(user, `a field "${into}"`, (frame) =>
    frame.getByRole('textbox', { name: into }),
  );
  await field.fill(text);
};

export const openHub = (user: User) => user.page.goto(user.hub);

export const addApp = async (user: User, app: string) => {
  await tap(user, `Add ${app}`);
  await see(user, 'Ready');
};

export const turnOnAgents = async (user: User, computer: string) => {
  await tap(user, 'Settings');
  await tap(user, 'Computers 1 Computer');
  await tap(user, `${computer} 1 app on`);
  await tap(user, 'Turn on');
  await tap(user, 'Add', { in: 'Models' });
  await tap(user, 'Small Claude Code');
};

export const askInChat = async (user: User, app: string, said: string) => {
  await tap(user, `Chat about ${app}`);
  await type(user, `Message about ${app}`, said);
  await tap(user, 'Send message');
};

export interface Computer {
  readonly name: string;
  readonly signInLink: () => Promise<string>;
  readonly restart: () => Promise<void>;
  readonly stop: () => Promise<void>;
  readonly log: () => string;
}

export const startComputer = (stack: Stack, name: string): Computer => {
  const home = join(stack.home, 'computers', name);
  let child: ChildProcess;
  let log = '';
  const start = () => {
    const [node, args, options] = fromSource(COMPUTER, [
      name,
      stack.connectUrl,
      home,
    ]);
    child = spawn(node, args, { ...options, stdio: 'pipe' });
    child.stdout?.on('data', (chunk: Buffer) => (log += chunk));
    child.stderr?.on('data', (chunk: Buffer) => (log += chunk));
  };
  const stop = async () => {
    if (child.exitCode !== null) return;
    const exited = new Promise((resolve) => child.once('exit', resolve));
    child.kill('SIGTERM');
    await exited;
  };
  start();
  return {
    name,
    signInLink: () =>
      until(
        `${name} to ask for a sign-in`,
        async () => /To sign in, open (\S+)/.exec(log)?.[1],
      ),
    restart: async () => {
      await stop();
      log = '';
      start();
      await until(`${name} to open its Tunnel again`, async () =>
        log.includes('Tunnel at') ? true : undefined,
      );
    },
    stop,
    log: () => log,
  };
};

export const approveSignIn = async (user: User, computer: Computer) => {
  await user.page.goto(await computer.signInLink());
  await tap(user, 'Approve');
  await see(user, 'signed in');
};
