import type { Topic } from '../../../../../shared/big-picture/index.ts';
import { persistentOrDisposable } from './persistent-or-disposable/index.ts';
import { AgentReadyFilm } from './film.tsx';

export const agentReady: Topic = {
  name: 'Agent ready',
  colour: 'ice',
  film: AgentReadyFilm,
  inside: [
    'Today, you do not write all the code yourself. [Agents|agents] write it with you.',
    'And everyone makes [mistakes|mistake], people and agents.',
    'So when you ship a table, std-toolkit [locks] it. A [snapshot] remembers every schema in it.',
    'Now an agent [changes] a schema. That makes a [new snapshot|new].',
    'Before anything ships, a test puts the old one and the new one [side by side|compare].',
    'Did the agent add a [version]? Then old rows can still be read. You [accept] the new snapshot, and ship.',
    'But did it [edit] a version that you already shipped? Then old rows would break, so the test [fails], and nothing ships.',
    'The test says why, so the agent can [fix] it: with a new version, or with an [explicit migration|explicit].',
    'The [table] keeps a snapshot too, so this is checked again before your new code uses it.',
  ],
  nested: [persistentOrDisposable],
};
