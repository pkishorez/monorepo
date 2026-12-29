import { ClaudeError } from '../contract/index.js';

const NEEDED_VERSION = /(\d+\.\d+\.\d+) or newer/;

export const failed = (message: string) => (cause: unknown) => {
  const needed = NEEDED_VERSION.exec(
    cause instanceof Error ? cause.message : '',
  )?.[1];
  return new ClaudeError({
    message:
      needed === undefined
        ? message
        : `Claude Code is too old: update it to ${needed} or newer`,
    cause,
  });
};
