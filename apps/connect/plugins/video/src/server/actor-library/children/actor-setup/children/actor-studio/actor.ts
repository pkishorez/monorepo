import { Actor } from '@kestack/kabuki';
import { Lanes } from './capabilities/lanes/contract/index.ts';
import { lanesLayer } from './capabilities/lanes/real/index.ts';
import { Clip } from './children/actor-clip/index.ts';
import { Video } from './children/actor-video/index.ts';
import { clipOf, clipsOf, queueOf, reads, StudioShape } from './logic/index.ts';

export const Studio = StudioShape.build({
  data: reads,
  provides: { capabilities: [Lanes], layer: lanesLayer },
  children: {
    videos: Actor.child(Video, { each: queueOf, input: (_, id) => ({ id }) }),
    clips: Actor.child(Clip, { each: clipsOf, input: (_, key) => clipOf(key) }),
  },
});
