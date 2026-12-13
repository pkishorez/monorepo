import { KokoroTTS } from 'kokoro-js';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
const voice = await KokoroTTS.from_pretrained(
  'onnx-community/Kokoro-82M-v1.0-ONNX',
  { dtype: 'q8', device: 'cpu' },
);
const stories = JSON.parse(readFileSync('stories.json'));
for (const [j, story] of stories.entries()) {
  const dir = 'take' + j;
  mkdirSync(dir, { recursive: true });
  const scenes = [];
  for (const [i, line] of story.lines.entries()) {
    const path = dir + '/' + i + '.wav';
    if (!existsSync(path))
      await (
        await voice.generate(line, {
          voice: ['bf_emma', 'af_heart', 'am_michael'][j],
          speed: 1,
        })
      ).save(path);
    const wav = readFileSync(path);
    const frames =
      Math.ceil((24 * (wav.length - 44)) / wav.readUInt32LE(28)) +
      (i === 6 ? 36 : 10);
    scenes.push({ frames, narration: line });
    console.log(j, i, frames / 24);
  }
  writeFileSync(dir + '.json', JSON.stringify({ j, scenes }));
}
