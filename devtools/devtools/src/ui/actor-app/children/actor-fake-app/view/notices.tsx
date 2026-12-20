import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import { isStale } from '../shared/index.js';
import type { Self } from './self.js';

export function Notices(self: Self) {
  return isStale(self) ? (
    <StaleBanner variant="failed">
      Can’t reach DevTools. This is what it said last.
    </StaleBanner>
  ) : null;
}
