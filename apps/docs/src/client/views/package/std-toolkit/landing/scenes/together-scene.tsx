import { motion } from 'motion/react';
import { CheckIcon, XIcon } from 'lucide-react';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { useSteps } from '../../../../shared/landing/index.ts';
import { Chip, Panel, Swap } from './pieces.tsx';

const PHASES = ['ready', 'saving', 'failed', 'again', 'saved'] as const;
const SAYS = {
  ready: 'Two tasks left in Trip',
  saving: 'Saving both changes',
  failed: 'Something went wrong. Neither is saved.',
  again: 'Trying again',
  saved: 'Both are saved',
} as const;
const SECONDS = [1.8, 1.8, 2.8, 1.6, 3.2];

export function TogetherScene() {
  const { ref, step } = useSteps(SECONDS);
  const phase = PHASES[step] ?? 'ready';
  const isSaving = phase === 'saving' || phase === 'again';
  const isNew = isSaving || phase === 'saved';
  const row = `flex h-14 items-center gap-3 rounded-control border-2 border-dashed px-3 transition-colors duration-500 ${isSaving ? 'border-(--plum) bg-(--plum-soft)' : 'border-transparent'}`;
  return (
    <div ref={ref} className="w-full max-w-sm">
      <Panel>
        <motion.div
          initial={false}
          animate={{ x: phase === 'failed' ? [0, -6, 6, -4, 4, 0] : 0 }}
          transition={{ duration: 0.5, ease: 'easeInOut' }}
          className="flex flex-col gap-2 p-2 text-label"
        >
          <div className={row}>
            <span className="grid size-5 place-items-center rounded-full ring-2 ring-foreground/20 ring-inset">
              <span
                className={`grid size-5 place-items-center rounded-full bg-foreground text-background transition-opacity duration-500 ${isNew ? '' : 'opacity-0'}`}
              >
                <CheckIcon className="size-3" strokeWidth={3} />
              </span>
            </span>
            <span className="flex-1">Pack bags</span>
            <Swap
              id={isNew ? 'done' : 'open'}
              className="justify-items-end text-muted-foreground"
            >
              {isNew ? 'Done' : 'To do'}
            </Swap>
          </div>
          <div className={row}>
            <Chip colour="leaf">Trip</Chip>
            <Swap
              id={isNew ? 'one' : 'two'}
              className="flex-1 justify-items-end text-muted-foreground"
            >
              {isNew ? '1 task left' : '2 tasks left'}
            </Swap>
          </div>
        </motion.div>
        <div className="flex h-14 items-center border-t-(length:--hairline) border-border px-5 text-label">
          <Swap id={phase}>
            {isSaving && <Spinner />}
            {phase === 'failed' && (
              <XIcon
                className="size-5 shrink-0 text-(--rose)"
                strokeWidth={2.5}
              />
            )}
            {phase === 'saved' && (
              <CheckIcon className="size-5" strokeWidth={2.5} />
            )}
            <span>{SAYS[phase]}</span>
          </Swap>
        </div>
      </Panel>
    </div>
  );
}
