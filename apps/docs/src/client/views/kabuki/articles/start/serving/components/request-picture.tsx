import { AnimatePresence, motion } from 'motion/react';
import {
  Box,
  ENTER,
  EXIT,
  Flash,
  Message,
  Pill,
  Roll,
  useSteps,
} from '../../../../../shared/index.ts';

const STEPS: ReadonlyArray<{
  readonly message?: { readonly text: string; readonly to: string };
  readonly label: string;
}> = [
  {
    message: { text: 'vite build', to: 'to Start' },
    label: 'the build comes to /blog/hello',
  },
  { label: '1 · read: the path as a Route' },
  { label: '2 · load: both levels at once' },
  { label: '3 · start: the Snapshot from that data' },
  {
    message: { text: 'blog/hello.html + data', to: 'to your host' },
    label: '4 · draw: the HTML, the data beside it',
  },
  { label: 'a visitor opens it: the HTML shows' },
  { label: 'it hydrates, and its Runtime starts' },
];
const DURATIONS = [1300, 1100, 1100, 1300, 1300, 1300, 2400];

const READ = 1;
const LOADING = 2;
const LOADED = 3;
const DRAWN = 5;
const HYDRATED = 6;

export function RequestPicture() {
  const [ref, step, round] = useSteps(DURATIONS, HYDRATED);
  const now = STEPS[step]!;
  const loader = step >= LOADED ? 'ready' : step >= LOADING ? 'loading' : '—';
  return (
    <div ref={ref} className="grid place-items-center px-2 py-10 sm:px-4">
      <div className="w-full max-w-lg">
        <div className="flex h-10 items-end justify-center">
          <AnimatePresence mode="popLayout">
            {now.message && (
              <motion.span
                key={`${round}-${step}`}
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0, transition: ENTER }}
                exit={{ opacity: 0, y: 14, transition: EXIT }}
                className="flex items-center gap-2"
              >
                <Message>{now.message.text}</Message>
                <span className="font-mono text-xs text-muted-foreground">
                  {now.message.to}
                </span>
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:gap-6">
          <div>
            <p className="mb-2 flex items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground">
              Build
              <Pill>no Runtime</Pill>
            </p>
            <div className="grid gap-2">
              <p className="font-mono text-[11px] text-muted-foreground">
                Route
              </p>
              <Box
                name={step >= READ ? 'Blog › Post' : '—'}
                compact
                flash={step >= READ ? round + 1 : 0}
              />
              <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                Static Data
              </p>
              {['Blog', 'Blog.Post'].map((place) => (
                <Box
                  key={place}
                  name={place}
                  compact
                  flash={step >= LOADED ? round + 1 : 0}
                >
                  <Pill>
                    <Roll value={loader} />
                  </Pill>
                </Box>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 flex items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground">
              Browser
              <Pill>
                <Roll value={step >= HYDRATED ? 'Runtime' : 'no Runtime'} />
              </Pill>
            </p>
            <div className="relative rounded-xl border border-border bg-muted/40 p-2">
              <p className="truncate rounded-md border border-border bg-background px-2 py-1 font-mono text-[11px] text-muted-foreground">
                /blog/hello
              </p>
              <div className="relative mt-2 h-[6.75rem] rounded-lg border border-border bg-background p-2.5">
                {step >= DRAWN && (
                  <motion.div
                    key={round}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1, transition: ENTER }}
                  >
                    <p className="text-[13px] font-medium">Hello</p>
                    <span className="mt-2 block h-1.5 w-full rounded-full bg-muted" />
                    <span className="mt-1.5 block h-1.5 w-4/5 rounded-full bg-muted" />
                    <span className="mt-3 inline-block">
                      <Pill>Static Data</Pill>
                    </span>
                  </motion.div>
                )}
                <Flash at={step >= HYDRATED ? round + 1 : 0} />
              </div>
            </div>
          </div>
        </div>
        <p className="mt-5 h-4 text-center font-mono text-[11px] text-muted-foreground">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={`${round}-${step}`}
              className="inline-block"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: ENTER }}
              exit={{ opacity: 0, transition: EXIT }}
            >
              {now.label}
            </motion.span>
          </AnimatePresence>
        </p>
      </div>
    </div>
  );
}
