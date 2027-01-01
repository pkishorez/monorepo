import { Act, Flow, Locator } from '@kestack/kabuki/fake';
import { address, macbook, studio } from '../../../../../../fakes/index.ts';
import { Computers } from '../index.ts';

const { role } = Locator;

export const button = (name: string) => role('button', { name });

export const press = (name: string) => Act.click(button(name));

export const onMacbook = (control: Parameters<typeof Act.on>[1]) =>
  Act.on(macbook.machine, control);

export const goesBack = address.do.PressBack();

export const computers = Flow.place(
  Computers,
  'your Computers',
  ({ props }) => props.at._tag === 'Computers',
);

export const settings = Flow.place(
  Computers,
  'the settings',
  ({ props }) => props.at._tag === 'Settings',
);

export const accountPage = Flow.place(
  Computers,
  'the page of an account',
  ({ props }) => props.at._tag === 'Agent',
);

export const modelsPage = Flow.place(
  Computers,
  'the page of the models',
  ({ props }) => props.at._tag === 'Models',
);

export const appPage = (name: string) =>
  Flow.place(
    Computers,
    `the page of ${name}`,
    ({ props }) => props.at._tag === 'AppSettings',
  );

export const openApp = (name: string) =>
  Flow.place(
    Computers,
    `${name}, open`,
    ({ props }) => props.at._tag === 'OpenApp',
  );

export const facts = {
  none: 'no Computer',
  replaced: `only ${studio.name}`,
  several: `${studio.name} beside ${macbook.name}`,
  noLine: 'no line to the Computer',
  noCloud: 'no line to Cloud',
  signedOut: 'a Claude that is signed out',
  missing: 'no Claude Code',
  old: 'a Claude Code that is too old',
  oldElsewhere: 'a Claude Code that something else updates',
  signingIn: 'a sign-in under way',
  onClaude: 'the page of Claude',
  chatGpt: 'a ChatGPT account',
  withKey: 'an account with a key',
  favourites: 'two Favourites',
  update: 'a newer Connect',
  made: 'an App made on the Computer',
  broken: 'a mistake in Habits',
  crashing: 'screens that crash',
  noScreen: 'a screen that can’t be downloaded',
  noDownloads: 'files that arrive damaged',
  app: (name: string) => `${name} on the Computer`,
};

export const AWAY = [facts.none, facts.replaced, facts.noLine];
