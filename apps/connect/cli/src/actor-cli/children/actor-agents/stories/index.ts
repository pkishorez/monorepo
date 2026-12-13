import { Story } from '@kestack/kabuki/fake';
import { Agents } from '../index.js';

const story = Story.for(Agents);

const turns = (provider: 'codex', on: boolean) =>
  story.send({ _tag: 'AgentTurned', provider, on });

export const readyStories = [
  story('reads the agents kept on here', {
    expect: (agents) =>
      agents._tag === 'Ready' &&
      agents.model.on.includes('claude') &&
      agents.model.stored.on.includes('claude'),
    next: [
      story('turns codex on', {
        steps: [turns('codex', true)],
        expect: (agents) =>
          agents.model.on.includes('codex') &&
          agents.model.stored.on.includes('codex'),
        next: [
          story('turns codex off again', {
            steps: [turns('codex', false)],
            expect: (agents) =>
              !agents.model.on.includes('codex') &&
              !agents.model.stored.on.includes('codex'),
          }),
        ],
      }),
    ],
  }),
];

export const recoveringStories = [
  story('waits for the settings kept here', {
    about:
      'Nothing reaches the agents until ke-connect.db answers: a change asked now waits until it is Ready.',
    expect: (agents) => agents._tag === 'Recovering',
    next: [
      story('the disk catches up', {
        steps: [Story.control('store', 'DiskCatchesUp', {})],
        expect: (agents) =>
          agents._tag === 'Ready' && agents.model.on.includes('claude'),
      }),
    ],
  }),
];
