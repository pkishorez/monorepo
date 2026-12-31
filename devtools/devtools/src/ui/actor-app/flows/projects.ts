import { Act, Locator } from '@kestack/kabuki/fake';
import { workbenchServer } from '../../workbench/services/workbench-server/fake/index.js';
import {
  follow,
  home,
  link,
  pick,
  press,
  project,
  worktree,
} from './places.js';

const { role, text } = Locator;

const folder = (name: string) => role('option', { name });

const picksBlog = Act.click(folder('blog, workbench.ts in main'));

const goesToCode = [
  press('Add project'),
  Act.click(folder('code')),
  Act.waitFor(text('With a workbench.ts')),
];

export const addsBlog = home.step('Adds a project from its folder', {
  do: [...goesToCode, picksBlog],
  to: project,
  see: [link('blog, Not running'), link('main, Not running')],
});

export const cannotAdd = home.step('Adds one as DevTools stops running', {
  do: [...goesToCode, workbenchServer.do.StopAnswering(), picksBlog],
  see: [text('DevTools isn’t running.')],
});

export const opensMonorepo = home.step('Opens a project', {
  do: [follow('monorepo, 1 failed, 5 running')],
  to: project,
  see: [link('feat/workbench, 4 running')],
});

export const worktreeIsDeleted = project.step(
  'One of its worktrees is deleted from the disk',
  {
    do: [
      workbenchServer.do.DeleteWorktree({
        project: 'monorepo',
        worktree: 'fix-login',
      }),
    ],
    see: [link('fix/login, 1 failed, 1 running').absent()],
  },
);

export const removesMonorepo = project.step('Removes the project', {
  about: 'Its folders stay as they are',
  do: [
    ...pick('More for monorepo', 'Remove project…'),
    press('Remove monorepo'),
  ],
  to: home,
  see: [
    link('monorepo, 1 failed, 5 running').absent(),
    link('notes, 1 running'),
  ],
});

export const opensReadme = project.step(
  'Opens a worktree with no workbench.ts',
  {
    do: [follow('docs/readme, Not running')],
    to: worktree,
    see: [text('No workbench.ts')],
  },
);
