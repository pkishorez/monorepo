import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { speak } from './speak.ts';

export interface Told {
  readonly says: string;
  readonly clip: string;
  readonly seconds: number;
  readonly at: readonly number[];
}

const WITH_ONE_BREATH = 14;
const PYTHON = process.env['WHISPER_PYTHON'] ?? 'python3';

const clipFor = (says: string) =>
  `${says
    .toLowerCase()
    .replaceAll(/[’']/g, '')
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-|-$/g, '')
    .slice(0, 60)}.m4a`;

const inBreaths = <A>(all: readonly A[]): readonly (readonly A[])[] =>
  all.length
    ? [all.slice(0, WITH_ONE_BREATH), ...inBreaths(all.slice(WITH_ONE_BREATH))]
    : [];

export const recordVoice = async (
  folder: string,
  sentences: readonly string[],
) => {
  const list = join(folder, 'voice.json');
  const told: readonly Told[] = existsSync(list)
    ? JSON.parse(readFileSync(list, 'utf8'))
    : [];
  const kept = told.filter(
    ({ says, clip }) =>
      sentences.includes(says) && existsSync(join(folder, clip)),
  );
  const missing = sentences.filter(
    (says) => !kept.some((one) => one.says === says),
  );
  const work = mkdtempSync(join(tmpdir(), 'voice-'));
  const fresh = await Promise.all(
    inBreaths(missing).map(async (breath, i) => {
      const wav = join(work, `${i}.wav`);
      const lines = join(work, `${i}.json`);
      writeFileSync(wav, await speak(breath));
      writeFileSync(
        lines,
        JSON.stringify(breath.map((says) => ({ says, clip: clipFor(says) }))),
      );
      const cut = execFileSync(
        PYTHON,
        [join(import.meta.dirname, 'cut.py'), wav, lines, folder],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] },
      );
      return JSON.parse(cut) as readonly Told[];
    }),
  );
  rmSync(work, { recursive: true });
  const all = [...kept, ...fresh.flat()];
  const inOrder = sentences.flatMap((says) =>
    all.filter((one) => one.says === says),
  );
  writeFileSync(list, `${JSON.stringify(inOrder, null, 2)}\n`);
  const used = new Set(inOrder.map(({ clip }) => clip));
  for (const file of readdirSync(folder))
    if (file.endsWith('.m4a') && !used.has(file)) rmSync(join(folder, file));
  return { recorded: missing.length, kept: kept.length };
};
