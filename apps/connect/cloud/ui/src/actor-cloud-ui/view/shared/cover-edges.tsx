import { PoweredBy } from '@kestack/brand/react';

export function CoverEdges() {
  return (
    <>
      <div className="absolute inset-x-0 top-0 hidden h-[max(var(--safe-top),2px)] bg-staging in-data-staging:block" />
      <PoweredBy className="absolute inset-x-0 bottom-[7%] mx-auto" />
    </>
  );
}
