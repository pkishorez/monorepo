import { BotIcon, CheckIcon, XIcon } from 'lucide-react';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { useSteps } from '../../../../shared/landing/index.ts';
import { Panel, Swap } from './pieces.tsx';

const SECONDS = [1.6, 2.8, 1.6, 3.4];

export function AgentScene() {
  const { ref, step } = useSteps(SECONDS);
  const isSecondTry = step > 1;
  const isChecking = step % 2 === 0;
  const verdict = isChecking ? 'checking' : isSecondTry ? 'safe' : 'stopped';
  const mark = isSecondTry ? 'bg-(--leaf-soft)' : 'bg-(--rose-soft)';
  return (
    <div ref={ref} className="w-full max-w-sm">
      <Panel>
        <div className="flex h-14 items-center gap-3 px-5">
          <BotIcon className="size-5" strokeWidth={1.75} />
          <span className="text-label font-semibold">Your agent</span>
        </div>
        <div className="flex flex-col gap-2 border-y-(length:--hairline) border-border px-5 py-4 text-label">
          <Swap id={isSecondTry ? 'adds' : 'edits'}>
            {isSecondTry ? 'Adds version 2 of Task' : 'Edits version 1 of Task'}
          </Swap>
          <div
            className={`flex h-11 items-center rounded-control px-3 transition-colors duration-500 ${mark}`}
          >
            <Swap id={isSecondTry ? 'new' : 'old'}>
              <span className="font-medium">Done</span>
              {isSecondTry
                ? 'yes or no, then a number'
                : 'yes or no, now a number'}
            </Swap>
          </div>
        </div>
        <div className="flex h-16 items-center px-5 text-label">
          <Swap id={`${verdict}-${isSecondTry}`}>
            {verdict === 'checking' && (
              <>
                <Spinner /> Checking old rows
              </>
            )}
            {verdict === 'stopped' && (
              <>
                <XIcon className="size-5 text-(--rose)" strokeWidth={2.5} />
                Stopped. Old rows would break.
              </>
            )}
            {verdict === 'safe' && (
              <>
                <CheckIcon className="size-5" strokeWidth={2.5} />
                Safe to ship
              </>
            )}
          </Swap>
        </div>
      </Panel>
    </div>
  );
}
