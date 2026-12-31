import { Act, Locator } from '@kestack/kabuki/fake';
import { codingAgents } from '../../../../../../fakes/index.ts';
import type { Ask, Question } from './asks.ts';
import {
  button,
  chat,
  chats,
  facts,
  goesBack,
  isHere,
  onMacbook,
  press,
} from './places.ts';

const { label, text } = Locator;

const sends = ({ prompt, answer }: Ask, field: string, send: string) => [
  ...(answer.length === 0
    ? []
    : [onMacbook(codingAgents.do.Answer({ parts: answer }))]),
  Act.type(label(field), prompt),
  press(send),
];

export const starts = (ask: Ask, needs: ReadonlyArray<string> = []) =>
  chats.step(`Asks “${ask.prompt}”: ${ask.about}`, {
    do: sends(ask, 'Ask the Assistant', 'Start a chat'),
    to: chat(ask.prompt),
    see: [label('Reply')],
    needs,
    unless: isHere,
    gives: [facts.chat(ask.prompt), facts.answer(ask.prompt)],
  });

export const goesOn = (title: string, ask: Ask) =>
  chat(title).step(`Says “${ask.prompt}”: ${ask.about}`, {
    do: sends(ask, 'Reply', 'Send reply'),
    unless: isHere,
    gives: [facts.answer(title)],
  });

export const isAnswered = (
  title: string,
  { last, within = 30 }: Pick<Ask, 'last' | 'within'>,
) =>
  chat(title).step(`It is answered: “${last}”`, {
    do: [Act.waitFor(text(last), { within })],
    see: [text(last), button('Stop the Assistant').absent()],
    unless: isHere,
    ends: [facts.answer(title)],
  });

export const stays = (title: string, seconds: number) =>
  chat(title).step(`Reads along for ${seconds} s`, { do: [Act.wait(seconds)] });

export const leaves = (title: string) =>
  chat(title).step('Goes back to the chats', {
    do: [goesBack],
    to: chats,
    see: [text(title)],
  });

export const opens = (title: string, sees?: string) =>
  chats.step(`Opens “${title}”`, {
    do: [Act.click(text(title))],
    to: chat(title),
    see: [text(sees ?? title)],
    needs: [facts.chat(title)],
  });

export const seesWaiting = (title: string) =>
  chats.step(`Sees that “${title}” waits for an answer`, {
    do: [Act.waitFor(text('Waiting for your answer'))],
    needs: [facts.answer(title)],
    unless: isHere,
    gives: [facts.question(title)],
  });

export const stops = (title: string) =>
  chat(title).step('Stops it', {
    do: [press('Stop the Assistant')],
    see: [text('Stopped.'), button('Stop the Assistant').absent()],
    unless: isHere,
    ends: [facts.answer(title)],
  });

export const isAsked = ({ prompt, asks }: Question) =>
  chat(prompt).step(`It asks “${asks}”`, {
    do: [Act.waitFor(text(asks))],
    see: [button('Answer').disabled(), button('Skip')],
    needs: [facts.answer(prompt)],
    unless: isHere,
    gives: [facts.question(prompt)],
  });

export const answers = ({ prompt }: Question, choice: string) =>
  chat(prompt).step(`Answers “${choice}”`, {
    do: [Act.click(text(choice)), press('Answer')],
    see: [button('Answer').absent(), text(choice)],
    unless: isHere,
    ends: [facts.question(prompt)],
  });

export const skips = ({ prompt, asks }: Question) =>
  chat(prompt).step(`Skips “${asks}”`, {
    do: [press('Skip')],
    see: [text('Skipped')],
    unless: isHere,
    ends: [facts.question(prompt)],
  });

export const looksInside = (title: string, steps: number, sees: string) =>
  chat(title).step(`Looks at its ${steps} steps`, {
    do: [press(`${steps} steps`)],
    see: [text(sees)],
    unless: [facts.answer(title)],
  });
