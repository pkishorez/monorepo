import { Act, Locator } from '@kestack/kabuki/fake';
import { macbook, net, studio } from '../../../../../../fakes/index.ts';
import { AWAY, button, computers, facts, press } from './places.ts';

const { text } = Locator;

const CANT_REACH = 'Can’t reach it';

const lines = [macbook.address, macbook.launcher].map((host) => ({ host }));

const removes = [
  Act.click(text('Stop this Computer')),
  press('Remove from Connect…'),
  press('Remove'),
];

const studioLines = [studio.address, studio.launcher].map((host) => ({ host }));

const studioTurnsOn = Act.on(studio.machine, studio.power.do.TurnOn());

export const removesTheOnlyOne = computers.step(
  `Stops ${macbook.name}, and removes it`,
  {
    do: removes,
    see: [text('Bring your Computer')],
    unless: [...AWAY, facts.several],
    gives: [facts.none],
  },
);

export const bringsStudio = computers.step(`${studio.name} runs Connect`, {
  do: [studioTurnsOn],
  see: [text(studio.name), text('Give it something to do')],
  ends: [facts.none],
  gives: [facts.replaced],
});

export const connectsAnother = computers.step(`Connects ${studio.name} too`, {
  do: [
    press('Connect another Computer'),
    studioTurnsOn,
    Act.waitFor(text(`${studio.name} is here`)),
    press('Close'),
  ],
  see: [text('2 online'), button(studio.name)],
  unless: AWAY,
  gives: [facts.several],
});

export const oneIsAway = computers.step(`The line to ${studio.name} drops`, {
  do: studioLines.map((line) => net.do.Cut(line)),
  see: [text('1 of 2 online')],
  needs: [facts.several],
});

export const removesIt = computers.step(
  `Stops ${studio.name}, and removes it`,
  {
    do: [press(studio.name), ...removes],
    see: [button(studio.name).absent(), text('Connect another Computer')],
    ends: [facts.several],
  },
);

export const goesAway = computers.step(`The line to ${macbook.name} drops`, {
  do: lines.map((line) => net.do.Cut(line)),
  see: [text(CANT_REACH), button('Add an account').disabled()],
  unless: [facts.none, facts.several],
  gives: [facts.noLine],
});

export const comesBack = computers.step(`The line to ${macbook.name} is back`, {
  do: lines.map((line) => net.do.Restore(line)),
  see: [text(CANT_REACH).absent()],
  ends: [facts.noLine],
});
