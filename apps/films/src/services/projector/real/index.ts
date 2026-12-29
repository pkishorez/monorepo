import { Effect, Layer, Queue, Stream } from 'effect';
import {
  lightTheme,
  loadFonts,
  makePlayer,
  makeStage,
  missingNeeds,
  darkTheme,
  type Player,
} from '@kestack/film-toolkit';
import {
  schemeOf,
  THEME_ATTRIBUTE,
} from '@kestack/web-platform/ui/foundations';
import type { Theme } from '@kestack/web-platform/ui/foundations';
import { keptFilm } from '../../../../films/library.ts';
import { Projector, ProjectorBroken } from '../contract/index.ts';
import type { Playing } from '../contract/index.ts';

const SHORT_SIDE = 900;
const TOLD_PER_SECOND = 20;
const KEPT_OPEN = 3;

const themeNow = () =>
  schemeOf(document.documentElement.getAttribute(THEME_ATTRIBUTE) as Theme) ===
  'dark'
    ? darkTheme
    : lightTheme;

const broken = (cause: unknown) =>
  new ProjectorBroken({
    message: cause instanceof Error ? cause.message : String(cause),
  });

const pagePainted = () =>
  new Promise<void>((done) => {
    requestAnimationFrame(() => setTimeout(done));
  });

const open = (film: string) => {
  const { score } = keptFilm(film);
  const canvas = document.createElement('canvas');
  canvas.className = 'block size-full';
  const stage = makeStage(score, {
    canvas,
    width: Math.round(SHORT_SIDE * Math.max(1, score.ratio)),
    height: Math.round(SHORT_SIDE * Math.max(1, 1 / score.ratio)),
    theme: themeNow(),
  });
  let told = { step: -1, playing: false };
  let tell: (now: Playing) => void = () => {};
  let last: Playing | undefined;
  const player = makePlayer(score, stage, (now) => {
    last = now;
    const step = Math.floor(now.t * TOLD_PER_SECOND);
    if (now.playing && told.playing && told.step === step) return;
    told = { step, playing: now.playing };
    tell(now);
  });
  const themes = new MutationObserver(() => {
    stage.wear(themeNow());
    player.redraw();
  });
  themes.observe(document.documentElement, {
    attributes: true,
    attributeFilter: [THEME_ATTRIBUTE],
  });
  return {
    player,
    enter: (into: HTMLElement, listener: (now: Playing) => void) => {
      tell = listener;
      into.append(canvas);
      if (last && !last.playing) tell(last);
      else player.show();
    },
    leave: () => {
      tell = () => {};
      player.stop();
      canvas.remove();
    },
    close: () => {
      themes.disconnect();
      player.dispose();
      stage.dispose();
    },
  };
};

export const browserProjectorLayer = Layer.sync(Projector)(() => {
  let loaded: Player | undefined;
  const opened = new Map<string, ReturnType<typeof open>>();
  const reopen = (film: string) => {
    const one = opened.get(film) ?? open(film);
    opened.delete(film);
    opened.set(film, one);
    const [oldest] = opened;
    if (oldest && opened.size > KEPT_OPEN) {
      oldest[1].close();
      opened.delete(oldest[0]);
    }
    return one;
  };
  return {
    canPlay: (film) =>
      Effect.sync(() => missingNeeds(keptFilm(film).score).length === 0),
    show: (film, into) =>
      Stream.callback<Playing, ProjectorBroken>((queue) =>
        Effect.gen(function* () {
          yield* Effect.promise(loadFonts);
          if (!opened.has(film)) yield* Effect.promise(pagePainted);
          const { player } = yield* Effect.acquireRelease(
            Effect.try({
              try: () => {
                const one = reopen(film);
                one.enter(into, (now) => Queue.offerUnsafe(queue, now));
                return one;
              },
              catch: broken,
            }),
            ({ player, leave }) =>
              Effect.sync(() => {
                if (loaded === player) loaded = undefined;
                leave();
              }),
          );
          loaded = player;
          return yield* Effect.never;
        }),
      ),
    play: Effect.tryPromise({
      try: async () => loaded?.play(),
      catch: broken,
    }),
    pause: Effect.sync(() => loaded?.pause()),
    seek: (t) => Effect.sync(() => loaded?.seek(t)),
  };
});
