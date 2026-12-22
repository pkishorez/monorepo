import { Effect, Queue, Stream } from 'effect';
import type { BrowserContext, ConsoleMessage } from 'playwright-core';
import { withoutToken } from '../../../rpc/workbench/contract/index.js';

const LONGEST_LINE = 2_000;

const IS_ABOUT_A_REQUEST = 'Failed to load resource';

const printed = (message: ConsoleMessage) => {
  const text = message.text();
  return text.startsWith(IS_ABOUT_A_REQUEST)
    ? `[${message.type()}] ${text} ${message.location().url}`
    : `[${message.type()}] ${text}`;
};

export const linesOf = (context: BrowserContext) =>
  Effect.gen(function* () {
    const queue = yield* Queue.unbounded<string>();
    const say = (line: string) =>
      Queue.offerUnsafe(queue, withoutToken(line).slice(0, LONGEST_LINE));
    context.on('framenavigated', (frame) => {
      if (frame.parentFrame() === null) say(`[page] ${frame.url()}`);
    });
    context.on('console', (message) => say(printed(message)));
    context.on('weberror', (failure) => {
      const error = failure.error();
      say(`[uncaught] ${error.stack ?? error.message}`);
    });
    return Stream.fromQueue(queue);
  });
