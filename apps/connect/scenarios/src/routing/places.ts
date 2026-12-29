import type { Page } from 'playwright-core';
import {
  addressNow,
  openAssistant,
  openChat,
  openTab,
  see,
  seeAddress,
  todo,
  todos,
} from '../shared/index.ts';

export const MILK = 'Buy milk';

const CHAT = /^\/assistant\/[^/]+\/chats\/[^/]+$/;

export interface Place {
  readonly name: string;
  readonly address: RegExp;
  readonly above: string;
  readonly open: (page: Page) => Promise<unknown>;
  readonly shows: (page: Page) => ReturnType<Page['getByRole']>;
}

const heading = (page: Page, name: string) =>
  page.getByRole('heading', { name, exact: true });

const said = (page: Page) => page.getByRole('log');

const assistantTab = (page: Page, name: string) =>
  page.getByRole('tab', { name, exact: true });

const pickAssistantTab = async (page: Page, name: string) => {
  await openAssistant(page);
  if (CHAT.test(addressNow(page))) await openAssistant(page);
  await assistantTab(page, name).click();
};

const openComputer = async (page: Page) => {
  await openTab(page, 'Computers');
  await page.getByRole('heading', { level: 2 }).getByRole('button').click();
};

const agents = (page: Page) => page.getByRole('list', { name: /^Agents on / });

export const cardOf = (page: Page, title: string) =>
  said(page)
    .getByRole('group', { name: 'From Todos' })
    .getByRole('button', { name: title })
    .last();

const picked = (page: Page, name: string) =>
  page.getByRole('tab', { name, exact: true, selected: true });

export const PLACES: ReadonlyArray<Place> = [
  {
    name: 'the Computers',
    address: /^\/$/,
    above: 'the Computers',
    open: (page) => openTab(page, 'Computers'),
    shows: (page) => page.getByRole('button', { name: 'Add an App to' }),
  },
  {
    name: 'Settings',
    address: /^\/settings$/,
    above: 'the Computers',
    open: async (page) => {
      await openTab(page, 'Computers');
      await page.getByRole('button', { name: /^Accounts/ }).click();
      await page.getByRole('menuitem', { name: 'Settings' }).click();
    },
    shows: (page) => heading(page, 'Settings'),
  },
  {
    name: 'a Computer',
    address: /^\/computers\/[^/]+$/,
    above: 'the Computers',
    open: openComputer,
    shows: agents,
  },
  {
    name: 'an agent',
    address: /^\/computers\/[^/]+\/agents\/[^/]+$/,
    above: 'a Computer',
    open: async (page) => {
      await openComputer(page);
      await agents(page).getByRole('button', { name: 'Claude' }).click();
    },
    shows: (page) => page.getByRole('list', { name: 'How it works' }),
  },
  {
    name: 'the chats',
    address: /^\/assistant\/[^/]+$/,
    above: 'the Computers',
    open: (page) => pickAssistantTab(page, 'Chats'),
    shows: (page) => picked(page, 'Chats'),
  },
  {
    name: 'what is scheduled',
    address: /^\/assistant\/[^/]+\/scheduled$/,
    above: 'the Computers',
    open: (page) => pickAssistantTab(page, 'Scheduled'),
    shows: (page) => picked(page, 'Scheduled'),
  },
  {
    name: 'the memory',
    address: /^\/assistant\/[^/]+\/memory$/,
    above: 'the Computers',
    open: (page) => pickAssistantTab(page, 'Memory'),
    shows: (page) => picked(page, 'Memory'),
  },
  {
    name: 'a chat',
    address: CHAT,
    above: 'the chats',
    open: async (page) => {
      await pickAssistantTab(page, 'Chats');
      await openChat(page, 'Use todos_add_todo');
    },
    shows: (page) => cardOf(page, MILK),
  },
  {
    name: 'a todo',
    address: /^\/apps\/todos\/[^/]+\/Todos\/milk$/,
    above: 'an App',
    open: (page) => cardOf(page, MILK).click(),
    shows: (page) =>
      todos(page).locator('[aria-current="true"]').filter({ hasText: MILK }),
  },
  {
    name: 'an App',
    address: /^\/apps\/todos$/,
    above: 'the Computers',
    open: (page) => openTab(page, 'Todos'),
    shows: (page) => todo(page, MILK),
  },
];

export const seePlace = async (page: Page, name: string) => {
  const place = PLACES.find((one) => one.name === name);
  if (place === undefined) throw new Error(`There is no place “${name}”.`);
  await seeAddress(page, place.address);
  await see(place.shows(page));
};
