import { Locator, Scene, Step } from '@kestack/kabuki/fake';
import { KabukiApps } from '../index.js';
import { foldedApps } from '../shared/index.js';

const scene = Scene.for(KabukiApps);

export const foldingScenes = ({
  app,
  open,
  first,
}: {
  readonly app: string;
  readonly open: number;
  readonly first: string;
}) => {
  const folder = Locator.role('button', { name: `${app}, ${open} open` });
  return [
    scene('folds the app', {
      steps: [Step.click(folder)],
      expect: (kabukiApps) => foldedApps(kabukiApps).includes(app),
      see: [folder],
      next: [
        scene('unfolds it again', {
          steps: [Step.click(folder)],
          expect: (kabukiApps) => !foldedApps(kabukiApps).includes(app),
          see: [Locator.role('link', { name: `${first}, connected` })],
        }),
      ],
    }),
  ];
};
