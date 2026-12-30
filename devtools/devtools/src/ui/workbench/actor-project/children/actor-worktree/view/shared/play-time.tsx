import { useEffect, useState } from 'react';
import { spanText } from '../../shared/index.js';
import type { Span } from '../../shared/index.js';

export function PlayTime({ span }: { readonly span: Span | null }) {
  const isPlaying = span !== null && span.to === null;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!isPlaying) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isPlaying]);
  return (
    span !== null && (
      <span className="shrink-0 whitespace-nowrap tabular-nums">
        {spanText(span, now)}
      </span>
    )
  );
}
