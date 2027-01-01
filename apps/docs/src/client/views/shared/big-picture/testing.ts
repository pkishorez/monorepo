import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { BigPictureParts } from './player/index.ts';
import {
  everyTopic,
  mainStory,
  type Placed,
  placeTopics,
  readLine,
  storyStartingAt,
} from './story/index.ts';

const twice = (names: readonly string[]) =>
  names
    .filter((name, i) => names.indexOf(name) !== i)
    .map((name) => `Two topics are called ${name}`);

const unheard = ({ id, topic }: Placed): readonly string[] => {
  const { film } = topic;
  if (!film) return [];
  const said = new Set(
    topic.inside.flatMap((line) => [...readLine(line).cues.keys()]),
  );
  const asked = new Set<string>();
  const look = (isReached: boolean) =>
    renderToStaticMarkup(
      createElement(film, {
        reached: (cue) => {
          asked.add(cue);
          return isReached;
        },
      }),
    );
  look(false);
  look(true);
  return [
    ...[...asked]
      .filter((cue) => !said.has(cue))
      .map((cue) => `${id}: its film waits for "${cue}", which nobody says`),
    ...[...said]
      .filter((cue) => !asked.has(cue))
      .map((cue) => `${id}: "${cue}" is marked, and its film ignores it`),
  ];
};

export const problemsIn = ({
  topics,
  end,
  voice,
}: BigPictureParts): readonly string[] => {
  const root = placeTopics(topics);
  const all = everyTopic(root);
  const story = [
    ...mainStory(root, end),
    ...all.flatMap((topic) => storyStartingAt(root, end, topic)),
  ];
  const silent = story
    .filter(
      ({ line: { says, words } }) =>
        voice.get(says)?.at.length !== words.length,
    )
    .map(({ line }) => `Nobody has recorded: ${line.says}`);
  return [
    ...twice(all.map(({ id }) => id)),
    ...new Set(silent),
    ...all.flatMap(unheard),
  ];
};
