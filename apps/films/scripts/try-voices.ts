import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { speakWithGemini } from './gemini.ts';

const LINE =
  'The most powerful thing you own is sitting on a desk. And it only works when you are there. What if it came with you? This is Connect. Your apps run on your own computer, and open on your phone. So have an idea. Make it an app. And use it from anywhere in the world, as long as your computer is on. Connect. Your computer, everywhere.';
const VOICES = [
  'Algieba',
  'Enceladus',
  'Umbriel',
  'Charon',
  'Iapetus',
  'Achird',
  'Vindemiatrix',
  'Sulafat',
];

const out = join(import.meta.dirname, '../out/voices');
mkdirSync(out, { recursive: true });

const speak = async (voice: string) => {
  const raw = join(out, `${voice}.wav`);
  const file = join(out, `${voice}.m4a`);
  writeFileSync(raw, await speakWithGemini(voice, LINE));
  const equallyLoud = ['-af', 'loudnorm=I=-18:TP=-2', '-ar', '48000'];
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-i',
    raw,
    ...equallyLoud,
    file,
  ]);
  rmSync(raw);
  return file;
};

for (const said of await Promise.allSettled(VOICES.map(speak)))
  console.log(said.status === 'fulfilled' ? said.value : String(said.reason));
