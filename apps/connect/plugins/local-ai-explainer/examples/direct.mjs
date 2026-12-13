import { bundle } from '@remotion/bundler';
import {
  renderMedia,
  selectComposition,
  renderStill,
} from '@remotion/renderer';
import { readFileSync } from 'node:fs';
const j = Number(process.argv[2]);
const props = JSON.parse(readFileSync('take' + j + '.json'));
const serveUrl = await bundle({
  entryPoint: process.cwd() + '/story.jsx',
  publicDir: process.cwd() + '/take' + j,
});
const composition = await selectComposition({
  serveUrl,
  id: 'Lesson',
  inputProps: props,
});
const options = { composition, serveUrl, inputProps: props };
if (process.argv[3]) {
  for (const k of process.argv.slice(3).map(Number))
    await renderStill({
      ...options,
      frame: Math.floor(composition.durationInFrames * k),
      output: 'still' + j + '-' + k + '.png',
    });
} else {
  await renderMedia({
    ...options,
    codec: 'h264',
    outputLocation: 'story' + j + '.mp4',
    concurrency: 4,
    crf: 17,
    overwrite: true,
    onProgress: ({ renderedFrames }) => {
      if (renderedFrames % 120 === 0)
        console.log(renderedFrames, composition.durationInFrames);
    },
  });
}
