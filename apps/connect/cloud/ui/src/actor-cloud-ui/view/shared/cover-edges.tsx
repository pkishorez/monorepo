import { PoweredBy } from '@kestack/brand/react';

export function CoverEdges() {
  return (
    <>
      <div className="absolute inset-x-0 top-0 bg-staging in-data-staging:h-[max(var(--safe-top),2px)]" />
      <PoweredBy className="absolute inset-x-0 bottom-[7%] mx-auto" />
    </>
  );
}
