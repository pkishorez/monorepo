import { Locator } from '@kestack/kabuki/fake';
import {
  ada,
  cloud,
  CLOUD,
  CLOUD_FROM_COMPUTERS,
  net,
} from '../../../../../../fakes/index.ts';
import { computers, facts, press, settings } from './places.ts';

const { text } = Locator;

const lines = [CLOUD, CLOUD_FROM_COMPUTERS].map((url) => ({
  host: new URL(url).hostname,
}));

export const opensSettings = computers.step('Opens the settings', {
  do: [press(`Settings. Signed in as ${ada.email}`)],
  to: settings,
  see: [text('Up to date')],
});

export const findsUpdate = settings.step('Checks, and finds an update', {
  do: [cloud.do.PublishConnect(), press('Check for updates')],
  see: [text('Update available')],
  unless: [facts.noCloud],
  gives: [facts.update],
});

export const updates = settings.step('Updates Connect', {
  do: [press('Update')],
  see: [text('Up to date')],
  unless: [facts.noCloud],
  ends: [facts.update],
});

export const cloudGoes = settings.step('Checks, with no line to Cloud', {
  do: [...lines.map((line) => net.do.Cut(line)), press('Check for updates')],
  see: [text('Couldn’t check')],
  unless: [facts.update],
  gives: [facts.noCloud],
});

export const cloudIsBack = settings.step('Checks again, once it is back', {
  do: [
    ...lines.map((line) => net.do.Restore(line)),
    press('Check for updates'),
  ],
  see: [text('Up to date')],
  ends: [facts.noCloud],
});
