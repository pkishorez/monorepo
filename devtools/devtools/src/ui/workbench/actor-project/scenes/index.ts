import { Locator, Scene, Step } from '@kestack/kabuki/fake';
import { worktreeScenes } from '../children/actor-worktree/scenes/index.js';
import { Project } from '../index.js';

const scene = Scene.for(Project);

const link = (name: string) => Locator.role('link', { name });

export const projectScenes = [
  scene('opens the worktree with most running', {
    steps: [Step.click(link('feat/workbench, 4 running'))],
    see: [Locator.role('button', { name: 'Stop all' })],
    next: [scene.route('Worktree', worktreeScenes)],
  }),
  scene('opens a worktree without a workbench.ts', {
    steps: [Step.click(link('docs/readme, Not running'))],
    see: [Locator.text('No workbench.ts')],
  }),
  scene('a worktree is deleted from the disk', {
    steps: [
      Step.control('workbenchServer', 'DeleteWorktree', {
        project: 'monorepo',
        worktree: 'fix-login',
      }),
    ],
    see: [link('fix/login, 1 failed, 1 running').absent()],
  }),
  scene('removes the project', {
    steps: [
      Step.click(Locator.role('button', { name: 'More for monorepo' })),
      Step.click(Locator.role('menuitem', { name: 'Remove project…' })),
      Step.click(Locator.role('button', { name: 'Remove monorepo' })),
    ],
  }),
];
