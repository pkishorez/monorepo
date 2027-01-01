import { motion } from 'motion/react';
import { CheckIcon, XIcon } from 'lucide-react';
import { useSteps } from '../../../../shared/landing/index.ts';
import { Panel, Swap } from './pieces.tsx';

const FIELDS = [
  { name: 'Title', good: 'Buy milk', bad: '' },
  { name: 'Project', good: 'Home', bad: 'Trip' },
  { name: 'Day', good: 'Today', bad: 'Friday' },
] as const;
const SECONDS = [1.4, 2.4, 1.4, 3.2];

export function CheckScene() {
  const { ref, step } = useSteps(SECONDS);
  const isBad = step > 1;
  const isRefused = step === 3;
  const isSaved = step === 1;
  return (
    <div ref={ref} className="w-full max-w-sm">
      <motion.div
        initial={false}
        animate={{ x: isRefused ? [0, -6, 6, -4, 4, 0] : 0 }}
        transition={{ duration: 0.5, ease: 'easeInOut' }}
      >
        <Panel>
          <div className="flex h-14 items-center px-5 text-label font-semibold">
            Task
          </div>
          <dl className="border-y-(length:--hairline) border-border px-5 py-2 text-label">
            {FIELDS.map(({ name, good, bad }) => (
              <div
                key={name}
                className="grid h-11 grid-cols-[5rem_1fr] items-center"
              >
                <dt className="font-normal text-muted-foreground">{name}</dt>
                <dd>
                  <Swap id={isBad ? 'bad' : 'good'}>
                    {isBad && bad === '' ? (
                      <span
                        className={`h-7 w-28 rounded-inset border-2 border-dashed transition-colors duration-500 ${isRefused ? 'border-(--rose) bg-(--rose-soft)' : 'border-foreground/15'}`}
                      />
                    ) : isBad ? (
                      bad
                    ) : (
                      good
                    )}
                  </Swap>
                </dd>
              </div>
            ))}
          </dl>
          <div className="flex h-14 items-center px-5 text-label">
            <Swap id={isRefused ? 'refused' : isSaved ? 'saved' : 'new'}>
              {isRefused ? (
                <>
                  <XIcon className="size-5 text-(--rose)" strokeWidth={2.5} />
                  Refused. It has no title.
                </>
              ) : isSaved ? (
                <>
                  <CheckIcon className="size-5" strokeWidth={2.5} />
                  Saved
                </>
              ) : (
                <span className="text-muted-foreground">A new task</span>
              )}
            </Swap>
          </div>
        </Panel>
      </motion.div>
    </div>
  );
}
