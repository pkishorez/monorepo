import { Fragment, type RefObject, useRef, useState } from 'react';
import {
  motion,
  type MotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from 'motion/react';
import { MoonIcon, SunIcon } from 'lucide-react';
import { Mark } from '@kestack/brand/react';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Theme } from '../shared/index.ts';
import { MINE, OTHERS } from './shared/index.ts';
import { LAST, type Scene, SCENES, WORLD } from './scenes.ts';
import { HOMES } from './town.ts';
import { useReel } from './use-reel.ts';

const FactoryActor = Actor.define('Factory', {}).build({});
const SOURCE = 'https://github.com/pkishorez/monorepo';
const DOCS = `${SOURCE}#readme`;
const SCREENS = 1.6;

function Header() {
  const { scheme, setTheme } = Theme.useTheme();
  const next = scheme === 'dark' ? 'light' : 'dark';
  const Icon = next === 'light' ? SunIcon : MoonIcon;
  return (
    <header className="fixed inset-x-0 top-0 z-10 flex h-16 items-center justify-between px-5 md:px-8">
      <span className="flex items-center gap-2.5 text-label font-semibold">
        <Mark id="stack" className="size-6" />
        kestack
      </span>
      <span className="flex items-center gap-1">
        <Button
          variant="ghost"
          render={<a href={SOURCE} target="_blank" rel="noreferrer" />}
        >
          GitHub
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Switch to ${next}`}
          onClick={() => setTheme(next)}
        >
          <Icon aria-hidden />
        </Button>
      </span>
    </header>
  );
}

function Word({
  children,
  at,
  order,
  time,
}: {
  readonly children: string;
  readonly at: number;
  readonly order: number;
  readonly time: MotionValue<number>;
}) {
  const late = order * 0.018;
  const stops = [
    at - 0.34 + late,
    at - 0.12 + late,
    at + 0.14 + late,
    at + 0.3 + late,
  ];
  const opacity = useTransform(time, stops, [0, 1, 1, 0]);
  const y = useTransform(time, stops, [44, 0, 0, -30]);
  const scale = useTransform(
    time,
    [at - 0.34 + late, at - 0.18 + late, at - 0.1 + late],
    [0.5, 1.12, 1],
  );
  return (
    <motion.span
      style={{ opacity, y, scale }}
      className="inline-block will-change-[transform,opacity]"
    >
      {children}
    </motion.span>
  );
}

function Caption({
  scene: { line, by },
  at,
  time,
}: {
  readonly scene: Scene;
  readonly at: number;
  readonly time: MotionValue<number>;
}) {
  const opacity = useTransform(
    time,
    [at - 0.34, at - 0.16, at + 0.14, at + 0.3],
    [at === 0 ? 1 : 0, 1, 1, 0],
  );
  const { strong } = by === 'others' ? OTHERS : MINE;
  return (
    <div
      aria-hidden="true"
      className="flex flex-col items-center gap-3 text-center text-foreground"
    >
      {by && (
        <motion.p
          style={{ opacity }}
          className="flex items-center gap-2 text-label text-muted-foreground will-change-[opacity]"
        >
          <span
            style={{ background: strong }}
            className="size-2.5 rounded-full"
          />
          {by === 'me' ? 'Made by me' : 'Made by others'}
        </motion.p>
      )}
      {line && (
        <p className="font-loud text-[2.5rem] leading-[1.08] text-balance md:text-6xl">
          {line.split(' ').map((word, order) => (
            <Fragment key={word}>
              <Word at={at} order={order} time={time}>
                {word}
              </Word>{' '}
            </Fragment>
          ))}
        </p>
      )}
      {at === 0 && (
        <motion.p
          style={{ opacity }}
          className="text-lede text-muted-foreground will-change-[opacity]"
        >
          Scroll to build it
        </motion.p>
      )}
    </div>
  );
}

function Ending({
  isShown,
  time,
}: {
  readonly isShown: boolean;
  readonly time: MotionValue<number>;
}) {
  const dim = useTransform(time, [WORLD + 0.3, LAST - 0.15], [0, 1]);
  const opacity = useTransform(time, [LAST - 0.45, LAST - 0.1], [0, 1]);
  const y = useTransform(time, [LAST - 0.45, LAST], [48, 0]);
  return (
    <div
      data-ui-theme="dark"
      className="pointer-events-none fixed inset-0 grid place-items-center px-6 text-foreground"
    >
      <motion.div
        style={{ opacity: dim }}
        className="absolute inset-0 bg-black/45"
      />
      <motion.div
        style={{ opacity, y }}
        className="relative flex flex-col items-center gap-8 text-center"
      >
        <h2 className="font-loud text-5xl leading-[1.05] text-balance md:text-8xl">
          {SCENES[LAST]?.name}
        </h2>
        <div inert={!isShown} className="pointer-events-auto">
          <Button render={<a href={DOCS} target="_blank" rel="noreferrer" />}>
            Explore the documentation
          </Button>
        </div>
      </motion.div>
    </div>
  );
}

function Town({
  labels,
  isShown,
  time,
}: {
  readonly labels: RefObject<HTMLUListElement | null>;
  readonly isShown: boolean;
  readonly time: MotionValue<number>;
}) {
  const opacity = useTransform(
    time,
    [WORLD - 0.35, WORLD - 0.12, WORLD + 0.15, WORLD + 0.35],
    [0, 1, 1, 0],
  );
  return (
    <motion.nav aria-label="My apps" style={{ opacity }}>
      <ul ref={labels} inert={!isShown}>
        {HOMES.map(({ name, folder }) => (
          <li key={name} className="fixed top-0 left-0">
            <Button
              variant="surface"
              size="xs"
              render={
                <a
                  href={`${SOURCE}/tree/main/${folder}`}
                  target="_blank"
                  rel="noreferrer"
                />
              }
            >
              {name}
            </Button>
          </li>
        ))}
      </ul>
    </motion.nav>
  );
}

function Rail({
  scenes,
  current,
  onGo,
}: {
  readonly scenes: readonly Scene[];
  readonly current: number;
  readonly onGo: (scene: number) => void;
}) {
  return (
    <nav
      aria-label="Scenes"
      className="fixed top-1/2 right-1 z-10 -translate-y-1/2 md:right-5"
    >
      <ol>
        {scenes.map(({ name }, i) => (
          <li
            key={name}
            className="flex h-11 items-center justify-end pointer-fine:h-9"
          >
            <Button
              variant="quiet"
              size="xs"
              aria-label={name}
              aria-current={i === current ? 'step' : undefined}
              onClick={() => onGo(i)}
            >
              <span className="pointer-events-none absolute right-full hidden opacity-0 transition-opacity duration-150 group-hover/button:opacity-100 group-focus-visible/button:opacity-100 lg:block">
                {name}
              </span>
              <span className="size-1.5 rounded-full bg-current transition-transform duration-200 group-aria-[current=step]/button:scale-[1.7] group-aria-[current=step]/button:bg-foreground" />
            </Button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function FactoryPage() {
  const still = useReducedMotion() ?? false;
  const labels = useRef<HTMLUListElement>(null);
  const { scheme } = Theme.useTheme();
  const {
    host,
    time,
    go,
    isNight = scheme === 'dark',
  } = useReel(still, labels);
  const [current, setCurrent] = useState(0);
  useMotionValueEvent(time, 'change', (t) => {
    setCurrent(Math.round(t));
  });
  const isDimmed = current === LAST;
  const scene = SCENES[current];
  return (
    <div
      data-ui-theme={isNight ? 'dark' : 'light'}
      className="isolate text-foreground"
      style={{ height: `${(LAST * SCREENS + 1) * 100}lvh` }}
    >
      <div
        ref={host}
        role="img"
        aria-label="As you scroll, the parts of kestack come together into a factory, and a green world grows around it."
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-lvh w-full opacity-0 transition-opacity duration-500 ease-out data-shown:opacity-100"
      />
      <main className="pointer-events-none fixed inset-x-0 bottom-10 mx-auto max-w-5xl px-8 md:px-12 md:bottom-12">
        {SCENES.slice(0, LAST).map(({ name, line }, i) =>
          i === 0 ? (
            <h1 key={name} className="sr-only">
              {name}
            </h1>
          ) : (
            <section key={name} className="sr-only">
              <h2>{name}</h2>
              <p>{line}</p>
            </section>
          ),
        )}
        {scene && current < LAST && (
          <Caption key={current} scene={scene} at={current} time={time} />
        )}
      </main>
      <Town labels={labels} isShown={current === WORLD} time={time} />
      <Ending isShown={isDimmed} time={time} />
      <div
        data-ui-theme={isDimmed || isNight ? 'dark' : 'light'}
        className="text-foreground"
      >
        <Header />
        <Rail scenes={SCENES} current={current} onGo={go} />
      </div>
    </div>
  );
}

export const FactoryView = View.make(FactoryActor, () => <FactoryPage />);
