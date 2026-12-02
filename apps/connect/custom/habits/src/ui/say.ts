import { Effect } from 'effect';
import type { Tone } from '@kestack/connect/plugin/custom';
import { useSandbox } from './sandbox.ts';

export function useSay() {
  const { host, run } = useSandbox();
  return (text: string, tone: Tone) => {
    void run(Effect.ignore(host.Toast({ text, tone })));
  };
}
