import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { PROJECTION, RecordSchema, type AgentRecord } from '../index.ts';
import { checkRecords, messagesOf, unfinished } from './check.ts';

const STORED = fileURLToPath(new URL('./stored/', import.meta.url));
const PROJECTED = fileURLToPath(new URL('./projected/', import.meta.url));

const RAISE =
  'The Messages of stored records changed: raise PROJECTION in shared/message.ts, then run the tests with AI_TOOLKIT_FREEZE=1';

const linesOf = (file: string): ReadonlyArray<unknown> =>
  readFileSync(file, 'utf8')
    .trimEnd()
    .split('\n')
    .map((line): unknown => JSON.parse(line));

const names = readdirSync(STORED).map((file) => file.replace('.jsonl', ''));

const recordsOf = (name: string) =>
  linesOf(`${STORED}${name}.jsonl`) as ReadonlyArray<AgentRecord>;

const write = (file: string, messages: ReadonlyArray<unknown>) => {
  mkdirSync(PROJECTED, { recursive: true });
  const lines = [{ projection: PROJECTION }, ...messages];
  writeFileSync(
    file,
    `${lines.map((line) => JSON.stringify(line)).join('\n')}\n`,
  );
};

describe('records stored by earlier versions', () => {
  it.each(names)(
    '%s still reads, gives the same Messages at this PROJECTION and draws the same chat',
    async (name) => {
      const records = recordsOf(name);
      const chat = checkRecords(records);
      expect(unfinished(chat)).toEqual([]);

      const file = `${PROJECTED}${name}.jsonl`;
      const messages = messagesOf(records);
      const [head, ...before] = existsSync(file) ? linesOf(file) : [];
      const known = (head as { projection?: number } | undefined)?.projection;
      if (process.env['AI_TOOLKIT_FREEZE'] === '1' && known !== PROJECTION)
        write(file, messages);
      else {
        expect(known, RAISE).toBe(PROJECTION);
        expect(before, RAISE).toEqual(messages);
      }

      await expect(`${JSON.stringify(chat, null, 1)}\n`).toMatchFileSnapshot(
        `./drawn/${name}.txt`,
      );
    },
  );
});

describe('the stored record', () => {
  it('keeps its shape: only add optional fields and new types', async () => {
    const shape = Schema.toJsonSchemaDocument(RecordSchema);
    await expect(`${JSON.stringify(shape, null, 1)}\n`).toMatchFileSnapshot(
      './record.shape.txt',
    );
  });
});
