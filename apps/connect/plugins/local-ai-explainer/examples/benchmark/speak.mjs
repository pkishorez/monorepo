import { KokoroTTS } from 'kokoro-js';
import fs from 'node:fs';
const tts = await KokoroTTS.from_pretrained(
  'onnx-community/Kokoro-82M-v1.0-ONNX',
  { dtype: 'q8', device: 'cpu' },
);
for (const [j, part] of fs
  .readFileSync('lessons.txt', 'utf8')
  .trim()
  .split('\n\n')
  .entries()) {
  const [first, ...lines] = part.split('\n'),
    [title, style, voice] = first.split(' | ');
  const scenes = [];
  fs.mkdirSync('audio' + j, { recursive: true });
  for (const [i, narration] of lines.entries()) {
    const f = 'audio' + j + '/' + i + '.wav';
    if (!fs.existsSync(f))
      await (await tts.generate(narration, { voice, speed: 1.09 })).save(f);
    const w = fs.readFileSync(f),
      frames =
        Math.ceil(((w.length - 44) * 60) / w.readUInt32LE(28)) +
        (i === lines.length - 1 ? 47 : 9);
    scenes.push({ narration, frames });
    console.log(j, i, frames);
  }
  fs.writeFileSync(
    j + '.json',
    JSON.stringify({ j, fps: 60, title, style, voice, scenes }),
  );
}
