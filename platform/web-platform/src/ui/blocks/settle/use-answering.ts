import { useEffect, useState } from 'react';

const ANSWERED_WITHIN = 1000;

export function useAnswering(): boolean {
  const [isAnswering, setAnswering] = useState(false);
  useEffect(() => {
    let ending: ReturnType<typeof setTimeout> | undefined;
    const asked = () => {
      setAnswering(true);
      clearTimeout(ending);
      ending = setTimeout(() => setAnswering(false), ANSWERED_WITHIN);
    };
    addEventListener('click', asked, { capture: true });
    return () => {
      removeEventListener('click', asked, { capture: true });
      clearTimeout(ending);
    };
  }, []);
  return isAnswering;
}
