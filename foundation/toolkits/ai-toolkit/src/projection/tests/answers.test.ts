import { describe, expect, it } from 'vitest';
import { claude } from '../index.ts';

describe('a reply in the words of each agent', () => {
  it('gives Claude every choice and the typed words', () => {
    const input = {
      questions: [{ question: 'Which?', options: [{ label: 'A' }] }],
    };
    expect(
      claude.answer(
        {
          toolName: 'AskUserQuestion',
          input,
          options: { toolUseID: 't', requestId: 'q' },
        },
        { 'Which?': { choices: ['A'], text: 'and B' } },
      ),
    ).toEqual({
      behavior: 'allow',
      updatedInput: { ...input, answers: { 'Which?': 'A, and B' } },
    });
  });
});
