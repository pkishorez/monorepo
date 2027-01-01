import { VoiceField } from '@kestack/web-platform/ui/blocks/voice-field';
import { Switch } from '@kestack/web-platform/ui/components/switch';
import { useRef, useState } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

const EVERY_MS = 80;
const PEAK_MS = 50;
const KEPT = 40;

const peakAt = (index: number) => {
  const isSpoken = Math.sin(index / 9) > -0.4;
  return isSpoken ? 0.12 + 0.3 * Math.abs(Math.sin(index * 1.7)) : 0.004;
};

const waveAt = (ms: number) => {
  const count = Math.floor(ms / PEAK_MS);
  const from = Math.max(0, count - KEPT);
  return {
    from,
    peaks: Array.from({ length: count - from }, (_, i) => peakAt(from + i)),
  };
};

export function Listening() {
  const [ms, setMs] = useState(0);
  const [isHearing, setIsHearing] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const hear = (isOn: boolean) => {
    setIsHearing(isOn);
    if (timer.current !== null) clearInterval(timer.current);
    timer.current = isOn
      ? setInterval(() => setMs((now) => now + EVERY_MS), EVERY_MS)
      : null;
  };
  return (
    <Panel>
      <div className="flex flex-col gap-4">
        <div className="relative h-16 rounded-full bg-muted/50">
          <VoiceField
            wave={waveAt(ms)}
            ms={ms}
            isHearing={isHearing}
            left={20}
            right={20}
          />
        </div>
        <label className="flex items-center gap-2 text-label">
          <Switch checked={isHearing} onCheckedChange={hear} />
          Someone is talking
        </label>
      </div>
    </Panel>
  );
}
