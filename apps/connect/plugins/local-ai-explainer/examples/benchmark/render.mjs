import { createCanvas } from '@napi-rs/canvas';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { paint } from './timeline.mjs';
import { bundle } from '@remotion/bundler';
import {
  renderMedia,
  selectComposition,
  renderStill,
} from '@remotion/renderer';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
for (const j of process.argv.slice(2).map(Number)) {
  const dir = 'work' + j;
  fs.mkdirSync(dir, { recursive: true });
  for (const name of ['film.jsx', 'timeline.mjs'])
    fs.copyFileSync(name, dir + '/' + name);
  fs.copyFileSync('films/' + j + '.mjs', dir + '/drawing.mjs');
  const draw = (await import('./' + dir + '/drawing.mjs')).default;
  const serveUrl = await bundle({
    entryPoint: process.cwd() + '/' + dir + '/film.jsx',
  });
  const inputProps = {
    ...JSON.parse(fs.readFileSync(j + '.json')),
    words: JSON.parse(fs.readFileSync(j + '.words.json')),
  };
  const composition = await selectComposition({
    serveUrl,
    id: 'Film',
    inputProps,
  });
  const opts = { serveUrl, composition, inputProps };
  await renderStill({
    ...opts,
    frame: Math.floor(
      composition.durationInFrames * (Number(process.env.COVER) || 0.33),
    ),
    output: j + '.png',
  });
  if (process.env.STILL) continue;
  const { width, height, durationInFrames: frames, fps } = composition;
  const target = j + '-silent.mp4';
  if (process.env.CHROMIUM) {
    await renderMedia({
      ...opts,
      codec: 'h264',
      muted: true,
      concurrency: 4,
      crf: 16,
      overwrite: true,
      outputLocation: target,
    });
  } else {
    const canvas = createCanvas(width, height),
      ctx = canvas.getContext('2d');
    const encoder = spawn(
      'ffmpeg',
      [
        '-loglevel',
        'error',
        '-y',
        '-f',
        'rawvideo',
        '-pix_fmt',
        'rgba',
        '-s',
        width + 'x' + height,
        '-r',
        String(fps),
        '-i',
        'pipe:0',
        '-an',
        '-vcodec',
        'libx264',
        '-threads',
        '4',
        '-preset',
        'veryfast',
        '-crf',
        '16',
        '-pix_fmt',
        'yuv420p',
        target,
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    );
    const exit = once(encoder, 'exit');
    for (let frame = 0; frame < frames; frame++) {
      paint(draw, ctx, inputProps, frame);
      if (frame % 600 === 0) console.log(j, frame, frames);
      if (!encoder.stdin.write(canvas.data()))
        await once(encoder.stdin, 'drain');
    }
    encoder.stdin.end();
    if ((await exit)[0] !== 0) throw Error('Encoding failed');
  }
  const wav = Buffer.alloc(composition.durationInFrames * 800);
  let off = 0;
  for (const [i, scene] of inputProps.scenes.entries()) {
    const audio = fs.readFileSync('audio' + j + '/' + i + '.wav');
    for (let h = 44; h < audio.length; h += 4)
      wav.writeInt16LE(
        Math.round(Math.min(1, Math.max(-1, audio.readFloatLE(h))) * 32600),
        off + (h - 44) / 2,
      );
    off += scene.frames * 800;
  }
  const pi = 2 * Math.PI;
  for (let n = 0; n < wav.length / 2; n++) {
    const t = n / 24000,
      beat = t / (0.34 + 0.013 * j),
      bar = Math.floor(beat / 8),
      root = 110 * 2 ** (([0, -3, 5, 2][bar % 4] + (j % 4)) / 12);
    const note = root * [2, 3, 4, 5, 6, 5, 4, 3][Math.floor(beat) % 8];
    const env = Math.sin((pi / 2) * (beat % 1)) * Math.exp(-4 * (beat % 1));
    const harmonic =
      (Math.sin(pi * root * t) + 0.45 * Math.sin(pi * root * 1.5 * t)) *
      Math.sin((Math.PI * (beat % 8)) / 8);
    const music =
      harmonic * 145 +
      env * Math.sin(pi * note * t) * 790 +
      Math.sin(pi * root * 4 * t) * Math.exp(-7 * (beat % 8)) * 420;
    const level = Math.min(1, t, (wav.length / 48000 - t) / 2);
    wav.writeInt16LE(
      Math.round(
        Math.max(
          -32766,
          Math.min(32766, wav.readInt16LE(n * 2) * 0.93 + music * level),
        ),
      ),
      2 * n,
    );
  }
  fs.writeFileSync(dir + '/mix.raw', wav);
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    '-i',
    j + '-silent.mp4',
    '-f',
    's16le',
    '-ar',
    '24000',
    '-ac',
    '1',
    '-i',
    dir + '/mix.raw',
    '-c:v',
    'copy',
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    '-movflags',
    '+faststart',
    j + '.mp4',
  ]);
  console.log('done', j);
}
