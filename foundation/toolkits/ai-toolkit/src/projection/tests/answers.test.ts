import { describe, expect, it } from 'vitest';
import type { ServerRequest } from '../../harness/codex/contract/index.ts';
import { antigravity, claude, codex } from '../index.ts';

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

  it('gives Codex a list of answers per question', () => {
    const request = {
      method: 'item/tool/requestUserInput',
      id: 7,
      params: {
        threadId: 's',
        turnId: 't',
        itemId: 'i',
        isBlocking: true,
        questions: [
          {
            id: 'color',
            header: 'Color',
            question: 'Which color?',
            isOther: true,
            isSecret: false,
            options: [{ label: 'Red', description: 'warm' }],
          },
        ],
      },
    } as unknown as ServerRequest;
    expect(codex.question(request)).toMatchObject({
      request: '7',
      call: 'i',
      kind: 'question',
      title: 'Which color?',
      items: [{ id: 'color', other: true, choices: [{ id: 'Red' }] }],
    });
    expect(
      codex.answer(request, { color: { choices: ['Red'], text: 'mostly' } }),
    ).toEqual({ answers: { color: { answers: ['Red', 'mostly'] } } });
    expect(codex.answer(request, null)).toEqual({ answers: {} });
  });

  it('fills in the form of Antigravity', () => {
    const request = {
      method: 'elicitation/create' as const,
      id: 3,
      params: {
        sessionId: 's',
        toolCallId: 'c',
        mode: 'form' as const,
        message: 'The agent has a question.',
        requestedSchema: {
          type: 'object' as const,
          properties: {
            q1: {
              type: 'string' as const,
              oneOf: [{ const: '1', title: 'Red' }],
            },
            q1_other: { type: 'string' as const, title: 'Other' },
          },
        },
      },
    };
    expect(
      antigravity.answer(request, { q1: { choices: ['1'], text: 'crimson' } }),
    ).toEqual({ action: 'accept', content: { q1: '1', q1_other: 'crimson' } });
    expect(antigravity.answer(request, null)).toEqual({ action: 'decline' });
  });
});
