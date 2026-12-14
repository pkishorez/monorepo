import { useState } from 'react';

export function Poster({
  src,
  className,
}: {
  readonly src: string | null;
  readonly className: string;
}) {
  const [refused, setRefused] = useState<string | null>(null);
  if (src === null || src === refused) return null;
  return (
    <img
      src={src}
      alt=""
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => setRefused(src)}
      className={className}
    />
  );
}
