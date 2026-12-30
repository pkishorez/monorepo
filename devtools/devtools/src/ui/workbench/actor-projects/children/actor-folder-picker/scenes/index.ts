import { Locator, Scene, Step } from '@kestack/kabuki/fake';
import { FolderPicker } from '../index.js';

const scene = Scene.for(FolderPicker);

const folder = (name: string) => Locator.role('option', { name });

const BLOG = 'blog, workbench.ts in main';

const server = (control: string) =>
  Step.control('workbenchServer', control, {});

export const pickerScenes = [
  scene('goes to the folder with the projects', {
    steps: [Step.click(folder('code'))],
    see: [
      Locator.text('With a workbench.ts'),
      folder('monorepo, workbench.ts in 3 worktrees, added'),
      folder(BLOG),
    ],
    next: [
      scene('adds one', {
        steps: [Step.click(folder(BLOG))],
        see: [
          Locator.role('link', { name: 'blog, Not running' }),
          Locator.role('link', { name: 'main, Not running' }),
        ],
      }),
      scene('adds one while DevTools stops running', {
        steps: [server('StopAnswering'), Step.click(folder(BLOG))],
        see: [Locator.text('DevTools isn’t running.')],
      }),
      scene('goes back up', {
        steps: [Step.click(Locator.role('button', { name: 'Home' }))],
        see: [folder('Documents')],
      }),
    ],
  }),
  scene('goes to an empty folder', {
    steps: [Step.click(folder('Music'))],
    see: [Locator.text('No folders here.')],
  }),
];
