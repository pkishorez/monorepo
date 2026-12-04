import type {
  Line,
  Summary,
} from '../../../../../../../../../../../contract/index.ts';
import { clock } from './format.ts';

export const transcriptMarkdown = (
  title: string,
  note: string,
  lines: ReadonlyArray<Line>,
): string =>
  [
    `# ${title}`,
    '',
    note,
    '',
    ...lines.map((line) => `**${clock(line.start)}** ${line.text}\n`),
  ].join('\n');

export const summaryMarkdown = (title: string, summary: Summary): string =>
  [
    `# ${title}`,
    '',
    summary.overview,
    '',
    '## Key points',
    '',
    ...summary.points.map((point) => `- **${clock(point.at)}** ${point.text}`),
    '',
    '## Chapters',
    '',
    ...summary.chapters.map(
      (chapter) => `- **${clock(chapter.at)}** ${chapter.title}`,
    ),
    '',
  ].join('\n');
