import { join } from 'node:path';
import {
  everyTopic,
  placeTopics,
  readLine,
} from '../../src/client/views/shared/big-picture/story/index.ts';
import { recordVoice } from './record.ts';

const PACKAGES = join(import.meta.dirname, '../../src/client/views/package');
const [name] = process.argv.slice(2);
if (!name) throw new Error('Say which package, such as std-toolkit.');

const folder = join(PACKAGES, name, 'big-picture');
const { topics } = await import(join(folder, 'topics/index.ts'));
const { END } = await import(join(folder, 'end.ts'));
const sentences = [
  ...everyTopic(placeTopics(topics)).flatMap(({ topic }) => [
    ...topic.inside,
    ...[topic.back, topic.open].filter((line) => line !== undefined),
  ]),
  END,
].map((written) => readLine(written).says);

const { recorded, kept } = await recordVoice(join(folder, 'voice'), sentences);
console.log(`Recorded ${recorded} sentences, kept ${kept}.`);
