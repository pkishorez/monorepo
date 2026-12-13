import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const [, , root, source] = process.argv;
if (!root || !source || !existsSync(join(root, 'files')))
  throw Error(
    'Pass a Plugin data folder and a folder with story0.mp4, story1.mp4 and story2.mp4',
  );
const stories = JSON.parse(
  readFileSync(
    fileURLToPath(new URL('./stories.json', import.meta.url)),
    'utf8',
  ),
);
const dir = join(root, 'files', 'lessons', 'retry-stories');
mkdirSync(dir, { recursive: true });
for (const i of stories.keys()) {
  const to = join(dir, i + '.mp4');
  copyFileSync(join(source, 'story' + i + '.mp4'), to + '.writing');
  renameSync(to + '.writing', to);
}
const manifest = join(root, 'retry-stories.json');
writeFileSync(
  manifest + '.writing',
  JSON.stringify({ createdAt: Date.now(), stories }),
);
renameSync(manifest + '.writing', manifest);
