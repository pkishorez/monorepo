import { FILES_IN_PROMPT } from '../../upload-files/contract/index.ts';

const BLANK_LINE = '\n\n'.length;

export const promptAsTyped = (prompt: string) => {
  const at = prompt.lastIndexOf(FILES_IN_PROMPT);
  return at < 0 ? prompt : prompt.slice(0, Math.max(at - BLANK_LINE, 0));
};
