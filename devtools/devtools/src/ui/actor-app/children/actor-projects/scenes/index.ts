import { Scene } from '@kestack/kabuki/fake';
import { folderPickerScenes } from '../children/actor-folder-picker/scenes/index.js';
import { Projects } from '../index.js';
import { projectsOf, pullRequestsOf } from '../shared/index.js';

const scene = Scene.for(Projects);

const opens = (name: string, path: string) =>
  scene(name, {
    steps: [
      scene.send('picker', '1', { _tag: 'FolderEntered', path }),
      scene.send('picker', '1', { _tag: 'OpenAsked' }),
    ],
    expect: (one) =>
      one._tag === 'Idle' &&
      one.model.highlighted === 'kestack' &&
      projectsOf(one).length === 1,
  });

export const firstProjectScenes = [
  scene('asks to add a project', {
    steps: [scene.send({ _tag: 'AddAsked' })],
    expect: (one) => one._tag === 'Choosing' && projectsOf(one).length === 0,
    next: [
      scene.child('picker', '1', folderPickerScenes),
      opens('opens a repository', '~/code/kestack'),
      scene('closes it', {
        steps: [scene.send({ _tag: 'Dismissed' })],
        expect: (one) => one._tag === 'Idle',
      }),
    ],
  }),
];

export const projectsScenes = [
  scene('asks to add a project', {
    steps: [scene.send({ _tag: 'AddAsked' })],
    expect: (one) => one._tag === 'Choosing',
    next: [opens('opens the repository it keeps', '~/code/kestack')],
  }),
  scene('removes it', {
    steps: [scene.send({ _tag: 'RemoveAsked', id: 'kestack' })],
    expect: (one) => projectsOf(one).length === 0,
  }),
];

export const lostProjectScenes = [
  scene('removes the Project whose folder is gone', {
    steps: [scene.send({ _tag: 'RemoveAsked', id: 'kestack' })],
    expect: (one) => projectsOf(one).length === 0,
  }),
];

const progressesOf = (one: Parameters<typeof pullRequestsOf>[0]) =>
  (pullRequestsOf(one)[0]?.pullRequests ?? []).map(({ number, progress }) => ({
    number,
    progress,
  }));

export const everyStateScenes = [
  scene('shows every open pull request', {
    steps: [scene.send({ _tag: 'FilterChosen', filter: 'all' })],
    expect: (one) => {
      const found = new Map(
        progressesOf(one).map(({ number, progress }) => [number, progress]),
      );
      return (
        found.size === 4 &&
        found.get(214)?.changed === 1 &&
        found.get(213)?.reviewed === found.get(213)?.total &&
        (found.get(211)?.reviewed ?? 0) > 0 &&
        found.get(211)?.changed === 0 &&
        found.get(212) === null
      );
    },
  }),
];

export const slowPullRequestsScenes = [
  scene('GitHub answers', {
    steps: [Scene.control('devtoolsServer', 'AnswerChanges', {})],
    expect: (one) => pullRequestsOf(one).length === 1,
  }),
];
