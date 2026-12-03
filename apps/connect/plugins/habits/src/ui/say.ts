import { Effect } from 'effect';
import type { Tone } from '@kestack/connect-plugin/ui';
import { useHost } from './host.ts';

export function useSay() {
  const { host, run } = useHost();
  return (text: string, tone: Tone) => {
    void run(Effect.ignore(host.Toast({ text, tone })));
  };
}
