import { setTimeout as wait } from 'node:timers/promises';

export interface Turn {
  readonly prompt: string;
  readonly earlier: ReadonlyArray<string>;
  readonly stopped: AbortSignal;
  readonly write: (text: string) => void;
  readonly ask: (
    question: string,
    choices: ReadonlyArray<string>,
  ) => Promise<string>;
}

const COUNT = /^Count to (\d+)/;

const BETWEEN_NUMBERS_MS = 300;

const count = async ({ write, stopped }: Turn, to: number) => {
  for (let number = 1; number <= to; number += 1) {
    write(number === 1 ? '1' : `, ${number}`);
    await wait(BETWEEN_NUMBERS_MS, undefined, { signal: stopped });
  }
};

export const reply = async (turn: Turn) => {
  const { prompt, earlier, write, ask } = turn;
  const to = COUNT.exec(prompt)?.[1];
  if (to !== undefined) return count(turn, Number(to));
  if (prompt === 'Ask me for a color')
    return write(`You chose ${await ask('Which color?', ['Red', 'Blue'])}.`);
  if (prompt === 'What did I say first?')
    return write(`You began with “${earlier[0] ?? 'nothing'}”.`);
  write(`You said: ${prompt}`);
};
