import { createHash } from 'node:crypto';
import {
  readFileSync,
  copyFileSync,
  mkdirSync,
  writeFileSync,
  renameSync,
  statSync,
} from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const root = process.argv[2];
for (const [course, start, count] of [
  ['art-of-explanation', 0, 10],
  ['retry-stories', 10, 3],
]) {
  if (process.argv[3] && process.argv[3] !== course) continue;
  const hash = createHash('sha256');
  for (let j = start; j < start + count; j++)
    for (const ext of ['.json', '.words.json', '.mp4', '.png'])
      hash.update(readFileSync(j + ext));
  const revision = hash.digest('hex').slice(0, 12);
  const dir = join(root, 'files', 'lessons', course, 'cut2-' + revision);
  mkdirSync(dir, { recursive: true });
  const published = Date.now();
  const entries = [],
    lessons = [];
  for (let i = 0; i < count; i++) {
    const j = start + i;
    const movie = j + '.mp4';
    const data = JSON.parse(readFileSync(j + '.json'));
    const words = JSON.parse(readFileSync(j + '.words.json'));
    const streams = JSON.parse(
      execFileSync('ffprobe', [
        '-v',
        'error',
        '-show_streams',
        '-of',
        'json',
        movie,
      ]),
    ).streams;
    if (
      !streams.some(
        (s) =>
          s.codec_type === 'video' &&
          s.avg_frame_rate === '60/1' &&
          Number(s.nb_frames) === data.scenes.reduce((n, x) => n + x.frames, 0),
      ) ||
      !words.length ||
      words.some(
        ([t], k) =>
          !Number.isFinite(t) || t < 0 || (k > 0 && words[k - 1][0] > t),
      ) ||
      !streams.some((s) => s.codec_type === 'audio') ||
      words.at(-1)[0] > Number(streams[0].duration)
    )
      throw Error(movie);
    const add = (kind, title, detail) =>
      entries.push({
        id: 'cut2-' + revision + '-' + j + '-' + kind,
        course,
        lesson: i,
        run:
          'Second cut · ' +
          ['Codex Astra 6.3', 'Claude Fable 5.2', 'Gemini 4 Neon High'][j % 3],
        at: published + entries.length,
        kind,
        title,
        detail: JSON.stringify(detail),
      });
    const cover = execFileSync('ffmpeg', [
      '-loglevel',
      'error',
      '-i',
      j + '.png',
      '-vf',
      'scale=480:-2',
      '-f',
      'image2pipe',
      '-vcodec',
      'mjpeg',
      '-',
    ]).toString('base64');
    add('artifact', data.style, {
      ...data,
      cover,
      duration: Number(streams[0].duration),
    });
    add('timing', 'Aligned transcript', words);
    add('stage', 'Rendered · ' + data.title, {
      duration: streams[0].duration,
      bytes: statSync(movie).size,
      renderer: 'Remotion composition · Skia · 60 fps',
      renderedAt: statSync(movie).mtimeMs,
      voice: data.voice,
    });
    lessons.push({
      title: data.title,
      transcript: data.scenes.map((s) => s.narration).join('\n\n'),
    });
    const target = join(dir, i + '.mp4');
    copyFileSync(movie, target + '.part');
    renameSync(target + '.part', target);
  }
  const file = join(root, course + '-cut2.json');
  writeFileSync(
    file + '.tmp',
    JSON.stringify({ revision, entries, lessons, at: Date.now() }),
  );
  renameSync(file + '.tmp', file);
}
