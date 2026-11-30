import { motion } from 'motion/react';
import {
  Box,
  ENTER,
  EXIT,
  Flash,
  Pill,
  Walkthrough,
  useWalkthrough,
} from '../../../../../components/index.ts';

/*
 * One Window's life in one tab. The Store holds two entries of wallet w1
 * from last time. A Read of w1 opens its Window: the stored entries load
 * from IndexedDB at once, stale. This tab holds the Window's Web Lock, so
 * its Strategy fetches; a third entry is stored, every tab hears it, and
 * the Read is fresh. The Read goes; the Window stays for its GC Time, then
 * its rows leave the Collection. The Store keeps every row. The Window, the
 * Read and its three entries keep their places from the start, faded until
 * they are there, so nothing grows; on a phone the Instance sits over the
 * Read.
 */

type Step = {
  readonly read: boolean;
  readonly window?: string;
  readonly rows: number;
  readonly stale?: boolean;
  readonly stored: number;
  readonly caption: string;
};

const STEPS: ReadonlyArray<Step> = [
  {
    read: false,
    rows: 0,
    stored: 2,
    caption:
      'The Store holds two entries of wallet w1 from last time. Nothing reads them, so none is loaded.',
  },
  {
    read: true,
    window: 'from IndexedDB',
    rows: 2,
    stale: true,
    stored: 2,
    caption:
      'A Page reads WalletEntries for w1. Its where opens Window w1, and the two stored entries show at once, stale.',
  },
  {
    read: true,
    window: 'Web Lock: this tab',
    rows: 3,
    stale: false,
    stored: 3,
    caption:
      'This tab holds the Window’s Web Lock, so its Strategy fetches. A third entry is stored, every tab hears it, and the Read is fresh.',
  },
  {
    read: false,
    window: 'GC Time: 5s',
    rows: 0,
    stored: 3,
    caption:
      'The Page goes. The Window stays open for its GC Time, in case it is read again.',
  },
  {
    read: false,
    rows: 0,
    stored: 3,
    caption:
      'Then its rows leave the Collection. The Store keeps all three entries.',
  },
];
const CAPTIONS = STEPS.map((each) => each.caption);

const ENTRIES = ['Coffee', 'Rent', 'Train'];

/** Shown, or faded out in its place. */
const reveal = (there: boolean) => ({
  initial: false as const,
  animate: there ? { opacity: 1, y: 0 } : { opacity: 0, y: 3 },
  transition: there ? ENTER : EXIT,
  'aria-hidden': !there,
});

export function WindowPicture() {
  const walk = useWalkthrough(CAPTIONS);
  const { step, round } = walk;
  const now = STEPS[step]!;
  const flash = (when: number) =>
    step === when ? round * 10 + when : undefined;
  return (
    <Walkthrough walk={walk}>
      <div className="px-4 py-8 sm:px-8">
        <div className="mx-auto grid max-w-md gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Box name="Replicas.layer" compact />
            <div className="ml-4 space-y-2 border-l border-border pl-3">
              <Box name="pocket·acct-1" compact />
              <div className="ml-4 border-l border-border pl-3">
                <motion.div {...reveal(now.window !== undefined)}>
                  <Box name="Window w1" compact flash={flash(1) ?? flash(3)}>
                    <Pill className="whitespace-nowrap">
                      {now.window ?? 'GC Time: 5s'}
                    </Pill>
                  </Box>
                </motion.div>
              </div>
            </div>
          </div>
          <motion.div
            {...reveal(now.read)}
            className="relative rounded-lg border border-border bg-background p-2 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
          >
            <p className="mb-1.5 flex items-center justify-between gap-2 text-[12px]">
              <span className="font-medium">WalletEntries</span>
              <span
                className={`font-mono text-[10px] transition-colors duration-300 ${step === 2 ? 'text-(--field-accent)' : 'text-muted-foreground'}`}
              >
                stale: {now.stale === false ? 'false' : 'true'}
              </span>
            </p>
            <ul className="space-y-1">
              {ENTRIES.map((entry, index) => (
                <motion.li
                  key={entry}
                  {...reveal(index < now.rows)}
                  className="rounded border border-border px-1.5 text-[10.5px] leading-[18px]"
                >
                  {entry}
                </motion.li>
              ))}
            </ul>
            <Flash at={flash(1) ?? flash(2)} />
          </motion.div>
        </div>
        <div className="relative mx-auto mt-4 flex max-w-md items-center justify-between rounded-lg border border-dashed border-border px-3 py-2 text-[11px]">
          <span className="font-medium">Store</span>
          <span className="font-mono text-[10px] text-muted-foreground">
            IndexedDB · {now.stored} entries
          </span>
          <Flash at={flash(2) ?? flash(4)} />
        </div>
      </div>
    </Walkthrough>
  );
}
