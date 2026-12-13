export const LEARNINGS_MAX = 50;

export interface Learning {
  readonly title: string;
  readonly learned: string;
  readonly why: string;
  readonly from: string;
}

interface Parsed {
  readonly head: string;
  readonly entries: ReadonlyArray<{
    readonly title: string;
    readonly body: string;
  }>;
}

const HEADING = /^## (.+)$/;

const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();

export const parseLearnings = (text: string): Parsed => {
  const lines = text.split(/\r?\n/);
  const head: Array<string> = [];
  const entries: Array<{ title: string; body: Array<string> }> = [];
  for (const line of lines) {
    const found = HEADING.exec(line);
    if (found !== null) entries.push({ title: found[1]!.trim(), body: [] });
    else if (entries.length === 0) head.push(line);
    else entries.at(-1)!.body.push(line);
  }
  return {
    head: head.join('\n').trim(),
    entries: entries.map(({ title, body }) => ({
      title,
      body: body.join('\n').trim(),
    })),
  };
};

const sameTitle = (a: string, b: string) =>
  oneLine(a).toLowerCase() === oneLine(b).toLowerCase();

export const bodyOf = (learning: Learning) =>
  [
    `- Learned: ${oneLine(learning.learned)}`,
    `- Why it matters: ${oneLine(learning.why)}`,
    `- From: ${oneLine(learning.from)}`,
  ].join('\n');

export const upsertLearning = (text: string, learning: Learning) => {
  const { head, entries } = parseLearnings(text);
  const title = oneLine(learning.title);
  const body = bodyOf(learning);
  const at = entries.findIndex((entry) => sameTitle(entry.title, title));
  const next =
    at === -1
      ? [...entries, { title, body }]
      : entries.map((entry, index) => (index === at ? { title, body } : entry));
  const kept = next.slice(Math.max(next.length - LEARNINGS_MAX, 0));
  return [
    ...(head === '' ? [] : [head, '']),
    ...kept.flatMap((entry) => [`## ${entry.title}`, entry.body, '']),
  ]
    .join('\n')
    .replace(/\n+$/, '\n');
};

export const fromLine = (at: number, chat: string) =>
  `${new Date(at).toISOString().slice(0, 10)} · chat ${chat}`;
