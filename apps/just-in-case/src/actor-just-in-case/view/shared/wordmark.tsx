import { Seal } from './seal.tsx';

export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2">
      <Seal />
      <span className="font-letter text-label">Just in Case</span>
    </span>
  );
}
