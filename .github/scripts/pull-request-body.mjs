import { readFileSync } from 'node:fs';

const START = '<!-- release-summary -->';
const END = '<!-- /release-summary -->';

export function bodyWithSummary(body, summary) {
  const start = body.indexOf(START);
  const end = body.indexOf(END);
  const written =
    start === -1 || end < start
      ? body
      : body.slice(0, start) + body.slice(end + END.length);
  return `${START}\n\n${summary.trim()}\n\n---\n\n${END}\n\n${written.trim()}\n`;
}

if (import.meta.main)
  process.stdout.write(
    bodyWithSummary(
      readFileSync(process.argv[2], 'utf8'),
      readFileSync(process.argv[3], 'utf8'),
    ),
  );
