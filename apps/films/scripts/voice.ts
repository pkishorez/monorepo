import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';
import type {
  Film,
  Recordings,
  writeScore as WriteScore,
} from '@kestack/film-toolkit';
import { speakWithGemini } from './gemini.ts';

const VOICE = 'af_heart';
const SPEED = 0.9;

const here = join(import.meta.dirname, '..');
const server = await createServer({
  configFile: join(here, 'vite.config.ts'),
  root: here,
  logLevel: 'error',
  server: { middlewareMode: true },
});
const room = mkdtempSync(join(tmpdir(), 'films-voice-'));
try {
  const { FILMS } = (await server.ssrLoadModule('/films/index.ts')) as {
    readonly FILMS: Readonly<Record<string, Film>>;
  };
  const { writeScore } = (await server.ssrLoadModule(
    '@kestack/film-toolkit',
  )) as {
    readonly writeScore: typeof WriteScore;
  };
  type Recording = Recordings[string];
  const known = JSON.parse(
    readFileSync(join(here, 'films/voice.json'), 'utf8'),
  ) as Recordings;
  const voices = new Map(
    Object.values(FILMS).flatMap((film) =>
      writeScore(film).lines.map(
        ({ what, voice = VOICE }) => [what, voice] as const,
      ),
    ),
  );
  const lines = [...voices]
    .filter(([text]) => !known[text]?.words)
    .map(([text, voice]) => ({
      voice,
      speed: SPEED,
      text,
      id: createHash('sha256').update(text).digest('hex').slice(0, 12),
    }));
  const out = (id: string) => join(here, 'public/voice', `${id}.m4a`);
  const wav = (id: string) => join(room, `${id}.wav`);
  type Said = Pick<Recording, 'seconds' | 'words'>;
  const python = (script: string, packages: readonly string[], ask: unknown) =>
    JSON.parse(
      execFileSync(
        'uv',
        [
          'run',
          '-q',
          '--no-project',
          '--python',
          '3.12',
          ...packages.flatMap((name) => ['--with', name]),
          'python',
          join(here, 'scripts', script),
        ],
        { input: JSON.stringify(ask), stdio: ['pipe', 'pipe', 'inherit'] },
      ).toString(),
    ) as readonly Said[];
  const speakWithKokoro = (some: typeof lines) =>
    python(
      'speak.py',
      ['numpy', 'soundfile', 'kokoro-onnx', 'onnx'],
      some.map((line) => ({ ...line, file: wav(line.id) })),
    );
  const speakInOneTake = async (voice: string, some: typeof lines) => {
    const [raw, take] = [wav(`${voice}-raw`), wav(voice)];
    const script = some.map(({ text }) => text).join('\n\n');
    writeFileSync(raw, await speakWithGemini(voice, script));
    const equallyLoud = ['-af', 'loudnorm=I=-18:TP=-2', '-ar', '48000'];
    execFileSync('ffmpeg', ['-v', 'error', '-i', raw, ...equallyLoud, take]);
    return python(
      'align.py',
      ['faster-whisper', 'av<16', 'soundfile', 'numpy'],
      { take, lines: some.map(({ text, id }) => ({ text, file: wav(id) })) },
    );
  };
  const isKokoro = (voice: string) => /^[a-z]{2}_/.test(voice);
  const said = new Map<string, Said>();
  for (const speaker of new Set(
    lines.map(({ voice }) => (isKokoro(voice) ? 'kokoro' : voice)),
  )) {
    const some = lines.filter(({ voice }) =>
      speaker === 'kokoro' ? isKokoro(voice) : voice === speaker,
    );
    const parts =
      speaker === 'kokoro'
        ? speakWithKokoro(some)
        : await speakInOneTake(speaker, some);
    some.forEach(({ id }, i) => said.set(id, parts[i]!));
  }
  for (const { id } of lines)
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-y',
      '-i',
      wav(id),
      '-c:a',
      'aac',
      '-b:a',
      '96k',
      '-movflags',
      '+faststart',
      out(id),
    ]);
  writeFileSync(
    join(here, 'films/voice.json'),
    `${JSON.stringify(
      {
        ...Object.fromEntries(
          Object.entries(known).filter(([text]) => voices.has(text)),
        ),
        ...Object.fromEntries(
          lines.map(({ text, id }) => [
            text,
            { file: `/voice/${id}.m4a`, ...said.get(id) },
          ]),
        ),
      },
      null,
      2,
    )}\n`,
  );
  console.log(`${lines.length} lines spoken`);
} finally {
  rmSync(room, { recursive: true });
  await server.close();
}
