import { Act, Locator } from '@kestack/kabuki/fake';
import { codingAgents, macbook, net } from '../../../../../../fakes/index.ts';
import { AWAY, button, chat, facts, onMacbook } from './places.ts';
import { CLAUDE } from './settings.ts';

const { text } = Locator;

const SIGNED_OUT = 'a Claude that is signed out';

const lines = [macbook.address, macbook.launcher].map((host) => ({ host }));

const away = `${macbook.name} is away`;

export const lineDrops = (title: string) =>
  chat(title).step(`The line to ${macbook.name} drops`, {
    do: lines.map((line) => net.do.Cut(line)),
    see: [text(away), button(away).disabled()],
    unless: [AWAY.power],
    gives: [AWAY.line],
  });

export const lineIsBack = (title: string) =>
  chat(title).step(`The line to ${macbook.name} is back`, {
    do: [Act.wait(3), ...lines.map((line) => net.do.Restore(line))],
    see: [text(away).absent()],
    ends: [AWAY.line],
  });

export const turnsOff = (title: string) =>
  chat(title).step(`${macbook.name} is turned off`, {
    do: [onMacbook(macbook.power.do.TurnOff())],
    see: [text(away), button(away).disabled()],
    unless: [AWAY.line],
    gives: [AWAY.power],
  });

export const turnsOn = (title: string) =>
  chat(title).step(
    `${macbook.name} is turned on, and says what it did not finish`,
    {
      do: [Act.wait(2), onMacbook(macbook.power.do.TurnOn())],
      see: [
        text('Connect restarted before this was done.'),
        text(away).absent(),
      ],
      ends: [AWAY.power, facts.answer(title)],
    },
  );

export const claudeSignsOut = (title: string) =>
  chat(title).step('Claude is signed out, in a terminal', {
    do: [onMacbook(codingAgents.do.SignOut(CLAUDE))],
    gives: [SIGNED_OUT],
  });

export const claudeSignsIn = (title: string) =>
  chat(title).step('Claude is signed in to again', {
    do: [
      onMacbook(
        codingAgents.do.SignIn({
          ...CLAUDE,
          account: 'ada@kestack.dev',
          plan: 'Max',
        }),
      ),
    ],
    ends: [SIGNED_OUT],
  });
