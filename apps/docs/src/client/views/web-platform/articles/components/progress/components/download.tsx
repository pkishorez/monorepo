import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Progress } from '@kestack/web-platform/ui/components/progress';
import { Panel } from '../../../shared/panel/index.ts';

const TOTAL = 40;

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export function Download() {
  const [done, setDone] = useState<number | null>(null);
  const download = async () => {
    for (let file = 0; file <= TOTAL; file++) {
      setDone(file);
      await wait(60);
    }
  };
  return (
    <Panel>
      <div className="flex flex-col gap-3">
        <p className="text-control tabular-nums">
          {done === null
            ? 'Ready to download'
            : done < TOTAL
              ? `${done} of ${TOTAL} files`
              : 'Downloaded'}
        </p>
        <Progress value={done ?? 0} max={TOTAL} label="Downloading files" />
        <div className="flex justify-end">
          <Button
            variant="secondary"
            disabled={done !== null && done < TOTAL}
            onClick={download}
          >
            Download
          </Button>
        </div>
      </div>
    </Panel>
  );
}
