import { useState } from 'react';

export const useCameFrom = (at: number) => {
  const [seen, setSeen] = useState<{
    readonly at: number;
    readonly cameFrom: 'before' | 'after' | null;
  }>({ at, cameFrom: null });
  if (at !== -1 && at !== seen.at)
    setSeen({
      at,
      cameFrom: seen.at === -1 ? null : at > seen.at ? 'after' : 'before',
    });
  return seen.cameFrom;
};
