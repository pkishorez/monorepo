import type { RecordingEntry } from '@kestack/ai-toolkit/harness/claude/fake';

export const told = (
  type: 'assistant' | 'user',
  agent: string | null,
  content: object,
) =>
  ({
    message: {
      type,
      parent_tool_use_id: agent,
      message: { role: type, content: [content] },
    },
  }) as unknown as RecordingEntry;

export const uses = (
  agent: string | null,
  id: string,
  name: string,
  input: object,
) => told('assistant', agent, { type: 'tool_use', id, name, input });

export const gets = (
  agent: string | null,
  id: string,
  content: object,
  isError = false,
) =>
  told('user', agent, {
    type: 'tool_result',
    tool_use_id: id,
    content: [content],
    is_error: isError,
  });

export const words = (text: string) => ({ type: 'text', text });
