import { Fragment, type RefObject, useRef, useState } from 'react';
import {
  motion,
  type MotionStyle,
  type MotionValue,
  useMotionValueEvent,
  useReducedMotion,
  transform,
  useTransform,
} from 'motion/react';
import { ArrowDownIcon, MoonIcon, SunIcon } from 'lucide-react';
import { Mark } from '@kestack/brand/react';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { Theme } from '../shared/index.ts';
import { AIR, MINE, OTHERS } from './shared/index.ts';
import { LAST, type Scene, SCENES, WORLD } from './scenes.ts';
import { HOMES } from './town.ts';
import { useReel } from './use-reel.ts';

const FactoryActor = Actor.define('Factory', {}).build({});
const SOURCE = 'https://github.com/pkishorez/monorepo';
const DOCS = `${SOURCE}#readme`;
const SCREENS = 1.6;
const ICONS = { light: SunIcon, dark: MoonIcon };
const TURN = { type: 'spring', visualDuration: 0.45, bounce: 0.3 } as const;

const nightIs = (night: MotionValue<number>) =>
  ({ '--night': night }) as MotionStyle;
const dimAt = transform([WORLD + 0.3, LAST - 0.15], [0, 1]);

function Header() {
  const still = useReducedMotion() ?? false;
  const { scheme, setTheme } = Theme.useTheme();
  const next = scheme === 'dark' ? 'light' : 'dark';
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
          <span aria-hidden className="grid place-items-center">
            {(['light', 'dark'] as const).map((name) => {
              const Icon = ICONS[name];
              const isOut = name !== next;
              return (
                <motion.span
                  key={name}
                  initial={false}
                  animate={{
                    opacity: isOut ? 0 : 1,
                    rotate: isOut && !still ? 120 : 0,
                    scale: isOut && !still ? 0.4 : 1,
                  }}
                  transition={TURN}
                  className="col-start-1 row-start-1"
                >
                  <Icon />
                </motion.span>
              );
            })}
          </span>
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
  const y = useTransform(time, stops, [18, 0, 0, -14]);
  const scale = useTransform(
    time,
    [at - 0.34 + late, at - 0.12 + late],
    [0.94, 1],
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
    [0, 1, 1, 0],
  );
  const { strong } = by === 'others' ? OTHERS : MINE;
  return (
    <div
      aria-hidden="true"
      className="flex flex-col items-center gap-3 text-center short:gap-1"
    >
      {by && (
        <motion.p
          style={{ opacity }}
          className="flex items-center gap-2 font-loud text-control font-bold will-change-[opacity]"
        >
          <span
            style={{ background: strong }}
            className="size-2.5 rounded-full"
          />
          {by === 'me' ? 'Made by me' : 'Made by others'}
        </motion.p>
      )}
      {line && (
        <p className="font-loud text-[2.5rem] leading-[1.08] text-balance md:text-6xl short:text-2xl">
          {line.split(' ').map((word, order) => (
            <Fragment key={word}>
              <Word at={at} order={order} time={time}>
                {word}
              </Word>{' '}
            </Fragment>
          ))}
        </p>
      )}
    </div>
  );
}

function Landing({
  isReady,
  time,
}: {
  readonly isReady: boolean;
  readonly time: MotionValue<number>;
}) {
  const opacity = useTransform(time, [0.02, 0.22], [1, 0]);
  const y = useTransform(time, [0, 0.24], [0, -72]);
  const visibility = useTransform(time, (t) =>
    t > 0.23 ? 'hidden' : 'visible',
  );
  return (
    <motion.div
      style={{ opacity, y, visibility }}
      className="absolute inset-x-0 top-[21svh] flex flex-col items-center gap-4 px-6 text-center will-change-[transform,opacity] md:top-[min(19svh,35svh-9rem)] short:top-14 short:gap-2"
    >
      <h1 className="font-loud text-[3.25rem] leading-[1.02] text-balance md:text-[min(6rem,8vw,12svh)] short:text-4xl">
        {SCENES[0]?.name}
      </h1>
      <p className="max-w-[34ch] text-lede font-medium text-balance md:max-w-none md:text-2xl short:text-control">
        {SCENES[0]?.line}
      </p>
      <p className="flex h-8 items-center gap-2 font-loud text-control font-bold">
        {isReady ? (
          <>
            Scroll to build it
            <ArrowDownIcon
              aria-hidden
              className="size-4 motion-safe:animate-bounce"
            />
          </>
        ) : (
          <Spinner className="block size-8" label="Loading the factory" />
        )}
      </p>
    </motion.div>
  );
}

function Mist({ time }: { readonly time: MotionValue<number> }) {
  const opacity = useTransform(
    time,
    [WORLD - 0.7, WORLD - 0.25, WORLD + 0.2, WORLD + 0.5],
    [0, 1, 1, 0],
  );
  return (
    <motion.div
      aria-hidden
      style={{ opacity }}
      className="mist pointer-events-none fixed inset-x-0 bottom-0 h-[46svh]"
    />
  );
}

function DocsButton() {
  return (
    <Button render={<a href={DOCS} target="_blank" rel="noreferrer" />}>
      Explore the documentation
    </Button>
  );
}

function Ending({
  isShown,
  time,
}: {
  readonly isShown: boolean;
  readonly time: MotionValue<number>;
}) {
  const dim = useTransform(() => 0.66 * dimAt(time.get()));
  const opacity = useTransform(time, [LAST - 0.45, LAST - 0.1], [0, 1]);
  const y = useTransform(time, [LAST - 0.45, LAST], [48, 0]);
  return (
    <div
      data-ui-theme="dark"
      className="pointer-events-none fixed inset-x-0 top-0 grid h-svh place-items-center px-6 text-foreground"
    >
      <motion.div
        style={{ opacity: dim, background: AIR.night }}
        className="absolute inset-x-0 top-0 h-lvh"
      />
      <motion.div
        style={{ opacity, y }}
        className="relative flex flex-col items-center gap-8 pb-[26svh] text-center"
      >
        <h2 className="font-loud text-5xl leading-[1.05] text-balance md:text-8xl short:text-4xl">
          {SCENES[LAST]?.name}
        </h2>
        <div inert={!isShown} className="pointer-events-auto">
          <DocsButton />
        </div>
      </motion.div>
    </div>
  );
}

function Town({
  labels,
  isPlaced,
  isShown,
  time,
}: {
  readonly isPlaced: boolean;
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
    <motion.nav
      aria-label="My apps"
      data-ui-theme="light"
      style={{ opacity }}
      className={isPlaced ? 'tags' : 'tags invisible'}
    >
      <ul ref={labels} inert={!isShown}>
        {HOMES.map(({ name, folder }) => (
          <li key={name} className="fixed top-0 left-0">
            <div>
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
            </div>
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
      className="fixed top-[50svh] right-1 z-10 -translate-y-1/2 max-md:hidden md:right-5 short:hidden"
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

function Plain() {
  return (
    <main
      style={{ background: `light-dark(${AIR.day}, ${AIR.night})` }}
      className="grid h-svh place-items-center px-6 text-foreground"
    >
      <Header />
      <div className="flex flex-col items-center gap-8 text-center">
        <h1 className="font-loud text-5xl leading-[1.05] text-balance md:text-8xl short:text-4xl">
          {SCENES[0]?.name}
        </h1>
        <DocsButton />
      </div>
    </main>
  );
}

function SafariBars() {
  return ['top-0', 'bottom-0'].map((edge) => (
    <div
      key={edge}
      aria-hidden
      style={{ background: `light-dark(${AIR.day}, ${AIR.night})` }}
      className={`pointer-events-none fixed inset-x-0 z-20 hidden h-1.5 supports-[-webkit-touch-callout:none]:block ${edge}`}
    />
  ));
}

function FactoryPage() {
  const still = useReducedMotion() ?? false;
  const labels = useRef<HTMLUListElement>(null);
  const { host, stage, time, night, go, isNight } = useReel(still, labels);
  const dark = useTransform(() => Math.max(night.get(), dimAt(time.get())));
  const [current, setCurrent] = useState(0);
  useMotionValueEvent(time, 'change', (t) => {
    setCurrent(Math.round(t));
  });
  if (stage === 'failed') return <Plain />;
  const isDimmed = current === LAST;
  const scene = SCENES[current];
  const theme = isNight === undefined ? undefined : isNight ? 'dark' : 'light';
  return (
    <motion.div
      data-ui-theme={theme}
      className="dusk isolate text-foreground"
      style={{
        height: `${(LAST * SCREENS + 1) * 100}svh`,
        ...nightIs(night),
      }}
    >
      <div
        style={{ background: `light-dark(${AIR.day}, ${AIR.night})` }}
        className="fixed inset-x-0 top-0 -z-20 h-lvh"
      />
      <div
        ref={host}
        role="img"
        aria-label="A snowy clearing in the woods, with a small workshop and a plot marked out. As you scroll, the parts of kestack come together into a factory, and a snowy city spreads out around it."
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-lvh w-full opacity-0 transition-opacity duration-700 ease-out data-shown:opacity-100"
      />
      <SafariBars key={theme} />
      <Mist time={time} />
      <main className="pointer-events-none fixed inset-x-0 top-0 mx-auto flex h-svh max-w-5xl flex-col justify-end px-8 pb-10 md:px-12 md:pb-12 short:pb-4">
        <Landing isReady={stage === 'open'} time={time} />
        {SCENES.slice(1, LAST).map(({ name, line }) => (
          <section key={name} className="sr-only">
            <h2>{name}</h2>
            <p>{line}</p>
          </section>
        ))}
        {scene && current > 0 && current < LAST && (
          <Caption key={current} scene={scene} at={current} time={time} />
        )}
      </main>
      <Town
        labels={labels}
        isPlaced={stage === 'open'}
        isShown={current === WORLD}
        time={time}
      />
      <Ending isShown={isDimmed} time={time} />
      <motion.div
        data-ui-theme={isDimmed ? 'dark' : theme}
        className="dusk text-foreground"
        style={nightIs(dark)}
      >
        <Header />
        <Rail scenes={SCENES} current={current} onGo={go} />
      </motion.div>
    </motion.div>
  );
}

export const FactoryView = View.make(FactoryActor, () => <FactoryPage />);
