import type { InstanceOf } from '@kestack/kabuki/types';
import type { WebsiteShape } from '../shape.ts';

type About = InstanceOf<typeof WebsiteShape>['data']['about']['value'];

export const aboutWords = (about: About) =>
  about._tag === 'Pending' ? null : (about.value?.words ?? null);
