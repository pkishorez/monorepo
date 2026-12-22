import { Locator, Scene } from '@kestack/kabuki/fake';
import { worktreeScenes } from '../children/actor-worktree/scenes/index.js';
import { Project } from '../index.js';

const scene = Scene.for(Project);

export const projectScenes = [
  scene('opens the worktree with most running', {
    steps: [
      scene.click(Locator.role('link', { name: 'feat/workbench, 4 running' })),
    ],
    see: [Locator.role('button', { name: 'Stop all' })],
    next: [scene.route('Worktree', worktreeScenes)],
  }),
  scene('removes the project', {
    steps: [
      scene.click(Locator.role('button', { name: 'More for monorepo' })),
      scene.click(Locator.role('menuitem', { name: 'Remove project…' })),
      scene.click(Locator.role('button', { name: 'Remove monorepo' })),
    ],
  }),
];
