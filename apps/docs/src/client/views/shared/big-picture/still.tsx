import { readLine, type Topic } from './story/index.ts';

export interface Shot {
  readonly topic: Topic;
  readonly until: string;
}

export function Still({ topic, until }: Shot) {
  const { film: Film, inside } = topic;
  const cues = inside.flatMap((line) => [...readLine(line).cues.keys()]);
  const seen = new Set(cues.slice(0, cues.indexOf(until) + 1));
  return <Film reached={(cue) => seen.has(cue)} />;
}
