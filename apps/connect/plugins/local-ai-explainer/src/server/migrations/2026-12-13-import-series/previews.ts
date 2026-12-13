import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Schema } from 'effect';
import type { FilesService } from '@kestack/connect-plugin/server';
import type { Series } from './legacy.ts';

const Preview = Schema.Struct({
  createdAt: Schema.Finite,
  stories: Schema.Array(
    Schema.Struct({ title: Schema.String, lines: Schema.Array(Schema.String) }),
  ),
});
export const previews = (
  root: string,
  files: FilesService,
): readonly Series[] => {
  const path = join(root, 'retry-stories.json');
  if (!existsSync(path)) return [];
  const { createdAt, stories } = Schema.decodeUnknownSync(Preview)(
    JSON.parse(readFileSync(path, 'utf8')),
  );
  return [
    {
      id: 'retry-stories',
      createdAt,
      topic: 'How retries work in Effect TS · Three visual stories',
      agent: 'codex',
      model: 'Story previews',
      voice: 'kokoro',
      state: 'ready',
      progress: 'Choose a story to watch',
      sources: [
        'https://effect.website/docs/error-management/retrying/',
        'https://effect.website/docs/scheduling/built-in-schedules/',
      ],
      lessons: stories.map(({ title, lines }, index) => ({
        title,
        transcript: lines.join('\n\n'),
        url: files.url('lessons/retry-stories/' + index + '.mp4'),
      })),
    },
  ];
};
