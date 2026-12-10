import {
  Component,
  type ReactNode,
  StrictMode,
  useEffect,
  useState,
} from 'react';
import { createRoot } from 'react-dom/client';
import {
  AnimatePresence,
  LayoutGroup,
  MotionConfig,
  motion,
  useReducedMotion,
  type Transition as MotionTransition,
} from 'motion/react';
import {
  ModeContext,
  ShotContext,
  SlideContext,
  ThemeContext,
  type Mode,
} from '../context.ts';
import {
  defaultTheme,
  HEIGHT,
  shotAt,
  WIDTH,
  type Deck,
  type Theme,
  type Transition,
} from '../deck.ts';
import { ease, timing } from '../motion.tsx';

interface Place {
  readonly slide: number;
  readonly step: number;
  readonly direction: 1 | -1;
}

const KEYS = new Set([
  'ArrowRight',
  'ArrowLeft',
  'ArrowUp',
  'ArrowDown',
  ' ',
  'PageDown',
  'PageUp',
  'Home',
  'End',
  'n',
  'p',
  'Escape',
]);

const clampPlace = (
  deck: Deck,
  slide: number,
  step: number,
): Omit<Place, 'direction'> => {
  const last = Math.max(0, deck.slides.length - 1);
  const at = Math.min(Math.max(0, Math.round(slide)), last);
  const steps = deck.slides[at]?.steps ?? 0;
  return { slide: at, step: Math.min(Math.max(0, Math.round(step)), steps) };
};

type Timing = MotionTransition;

/**
 * Each transition's arrive and leave, with the timing inside each variant: leaving runs about 30% faster
 * than arriving, both on strong ease-outs, so a press feels answered at once.
 */
const variantsOf = (transition: Transition, still: boolean) => {
  const page = (big = false, delay = 0): Timing => ({
    duration: big ? 0.7 : timing.page,
    ease: big ? ease.drawer : ease.expo,
    delay,
  });
  const leave = (big = false): Timing => ({
    duration: big ? 0.5 : timing.pageExit,
    ease: ease.out,
  });
  if (transition === 'none')
    return {
      enter: () => ({}),
      center: { transition: { duration: 0 } },
      exit: () => ({ transition: { duration: 0 } }),
    };
  if (still)
    return {
      enter: () => ({ opacity: 0 }),
      center: { opacity: 1, transition: { duration: 0.2, ease: ease.out } },
      exit: () => ({
        opacity: 0,
        transition: { duration: 0.15, ease: ease.out },
      }),
    };
  switch (transition) {
    case 'slide':
      return {
        enter: (direction: number) => ({ x: direction * WIDTH, opacity: 1 }),
        center: { x: 0, opacity: 1, transition: page(true) },
        exit: (direction: number) => ({
          x: -direction * WIDTH * 0.3,
          opacity: 0,
          transition: leave(true),
        }),
      };
    case 'rise':
      return {
        enter: (direction: number) => ({
          y: direction * 48,
          opacity: 0,
          scale: 0.99,
        }),
        center: { y: 0, opacity: 1, scale: 1, transition: page() },
        exit: (direction: number) => ({
          y: -direction * 32,
          opacity: 0,
          scale: 0.99,
          transition: leave(),
        }),
      };
    case 'zoom':
      return {
        enter: (direction: number) => ({
          scale: direction > 0 ? 1.08 : 0.94,
          opacity: 0,
        }),
        center: { scale: 1, opacity: 1, transition: page() },
        exit: (direction: number) => ({
          scale: direction > 0 ? 0.94 : 1.08,
          opacity: 0,
          transition: leave(),
        }),
      };
    case 'blur':
      return {
        enter: () => ({ opacity: 0, filter: 'blur(12px)', scale: 1.02 }),
        center: {
          opacity: 1,
          filter: 'blur(0px)',
          scale: 1,
          transition: page(),
        },
        exit: () => ({
          opacity: 0,
          filter: 'blur(12px)',
          scale: 0.99,
          transition: leave(),
        }),
      };
    case 'flip':
      return {
        enter: (direction: number) => ({
          rotateY: direction * 60,
          opacity: 0,
          z: -300,
        }),
        center: { rotateY: 0, opacity: 1, z: 0, transition: page(true) },
        exit: (direction: number) => ({
          rotateY: -direction * 60,
          opacity: 0,
          z: -300,
          transition: leave(true),
        }),
      };
    case 'flow':
      // For decks with a World: the camera leads, the words follow a beat later, as if flown past.
      return {
        enter: (direction: number) => ({
          opacity: 0,
          scale: direction > 0 ? 0.97 : 1.03,
          filter: 'blur(6px)',
        }),
        center: {
          opacity: 1,
          scale: 1,
          filter: 'blur(0px)',
          transition: { duration: 0.6, ease: ease.expo, delay: 0.12 },
        },
        exit: (direction: number) => ({
          opacity: 0,
          scale: direction > 0 ? 1.04 : 0.97,
          filter: 'blur(6px)',
          transition: { duration: 0.3, ease: ease.out },
        }),
      };
    case 'fade':
      return {
        enter: () => ({ opacity: 0 }),
        center: {
          opacity: 1,
          transition: { duration: 0.45, ease: ease.out },
        },
        exit: () => ({
          opacity: 0,
          transition: { duration: 0.3, ease: ease.out },
        }),
      };
  }
};

class Guard extends Component<
  { readonly children: ReactNode; readonly theme: Theme },
  { error: Error | null }
> {
  override state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  override render() {
    if (this.state.error === null) return this.props.children;
    return (
      <div
        style={{
          position: 'absolute',
          inset: 0,
          padding: 120,
          fontFamily: this.props.theme.mono,
          color: '#fca5a5',
          fontSize: 30,
          whiteSpace: 'pre-wrap',
        }}
      >
        <div
          style={{
            fontSize: 22,
            letterSpacing: '0.2em',
            textTransform: 'uppercase',
            marginBottom: 24,
          }}
        >
          This slide failed
        </div>
        {String(this.state.error.stack ?? this.state.error.message)}
      </div>
    );
  }
}

const useFit = () => {
  const measure = () =>
    window.parent === window
      ? Math.min(window.innerWidth / WIDTH, window.innerHeight / HEIGHT)
      : 1;
  const [scale, setScale] = useState(measure);
  useEffect(() => {
    const resized = () => setScale(measure());
    window.addEventListener('resize', resized);
    return () => window.removeEventListener('resize', resized);
  }, []);
  return scale;
};

const stepsOf = (deck: Deck, slide: number) => deck.slides[slide]?.steps ?? 0;

const stepped = (
  deck: Deck,
  { slide, step }: Omit<Place, 'direction'>,
  key: string,
): Omit<Place, 'direction'> => {
  const last = deck.slides.length - 1;
  if (key === 'Home') return { slide: 0, step: 0 };
  if (key === 'End') return { slide: last, step: stepsOf(deck, last) };
  if (['ArrowRight', 'ArrowDown', ' ', 'PageDown', 'n'].includes(key)) {
    if (step < stepsOf(deck, slide)) return { slide, step: step + 1 };
    return slide < last ? { slide: slide + 1, step: 0 } : { slide, step };
  }
  if (['ArrowLeft', 'ArrowUp', 'PageUp', 'p'].includes(key)) {
    if (step > 0) return { slide, step: step - 1 };
    return slide > 0
      ? { slide: slide - 1, step: stepsOf(deck, slide - 1) }
      : { slide, step };
  }
  return { slide, step };
};

// A family is a plain name ("Fraunces") or a full Google Fonts spec ("Fraunces:opsz,wght@9..144,100..900").
// Plain names try the widest variable range first and fall back, since Google refuses ranges a family lacks.
const loadFont = (family: string) => {
  const name = family.split(':')[0]!.trim().replace(/ /g, '+');
  const tries = family.includes(':')
    ? [family.trim().replace(/ /g, '+')]
    : [
        `${name}:ital,wght@0,100..900;1,100..900`,
        `${name}:wght@100..900`,
        `${name}:ital,wght@0,400;0,700;1,400`,
        name,
      ];
  const attempt = (index: number) => {
    const spec = tries[index];
    if (spec === undefined) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${spec}&display=swap`;
    link.onerror = () => {
      link.remove();
      attempt(index + 1);
    };
    document.head.append(link);
  };
  attempt(0);
};

const tell = (message: Record<string, unknown>) => {
  if (window.parent !== window)
    window.parent.postMessage({ deckFrame: true, ...message }, '*');
};

function Player({
  deck,
  id,
  mode,
  start,
}: {
  readonly deck: Deck;
  readonly id: string;
  readonly mode: Mode;
  readonly start: Omit<Place, 'direction'>;
}) {
  const theme: Theme = { ...defaultTheme, ...deck.theme };
  const [place, setPlace] = useState<Place>({
    ...clampPlace(deck, start.slide, start.step),
    direction: 1,
  });
  const scale = useFit();

  useEffect(() => {
    tell({
      type: 'ready',
      id,
      title: deck.title,
      slides: deck.slides.map((each, index) => ({
        title: each.title ?? `Slide ${index + 1}`,
        notes: each.notes ?? '',
        steps: each.steps ?? 0,
      })),
    });
    const heard = (event: MessageEvent) => {
      const data = event.data as {
        deckFrame?: boolean;
        type?: string;
        slide?: number;
        step?: number;
      };
      if (data?.deckFrame !== true || data.type !== 'go') return;
      setPlace((was) => {
        const next = clampPlace(deck, data.slide ?? 0, data.step ?? 0);
        if (next.slide === was.slide && next.step === was.step) return was;
        const forward =
          next.slide > was.slide ||
          (next.slide === was.slide && next.step >= was.step);
        return { ...next, direction: forward ? 1 : -1 };
      });
    };
    const pressed = (event: KeyboardEvent) => {
      if (!KEYS.has(event.key)) return;
      event.preventDefault();
      // Inside the app the Stage decides where to go; opened on its own, the deck steps itself.
      if (window.parent !== window)
        return tell({ type: 'key', key: event.key });
      setPlace((was) => {
        const next = stepped(deck, was, event.key);
        if (next.slide === was.slide && next.step === was.step) return was;
        const forward =
          next.slide > was.slide ||
          (next.slide === was.slide && next.step >= was.step);
        return { ...next, direction: forward ? 1 : -1 };
      });
    };
    window.addEventListener('message', heard);
    window.addEventListener('keydown', pressed);
    return () => {
      window.removeEventListener('message', heard);
      window.removeEventListener('keydown', pressed);
    };
  }, [deck, id]);

  useEffect(() => {
    for (const family of deck.fonts ?? []) loadFont(family);
  }, [deck]);

  const current = deck.slides[place.slide];
  const steps = current?.steps ?? 0;
  const step = mode === 'thumb' ? steps : place.step;
  const transition = current?.transition ?? deck.transition ?? 'fade';
  const still = useReducedMotion() ?? false;
  const motionOf = variantsOf(transition, still);
  const state = {
    index: place.slide,
    step,
    steps,
    active: true,
    direction: place.direction,
  };
  const shot = shotAt(deck, place.slide, step);
  const Backdrop = deck.world;

  return (
    <ThemeContext.Provider value={theme}>
      <ModeContext.Provider value={mode}>
        <MotionConfig reducedMotion="user">
          <div
            style={{
              position: 'fixed',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: theme.background,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: WIDTH,
                height: HEIGHT,
                zoom: scale,
                position: 'relative',
                overflow: 'hidden',
                background: current?.background ?? theme.background,
                color: theme.foreground,
                fontFamily: theme.font,
                perspective: 2000,
                transition: 'background 400ms ease',
              }}
            >
              {Backdrop && (
                <div style={{ position: 'absolute', inset: 0 }}>
                  <SlideContext.Provider value={state}>
                    <ShotContext.Provider value={shot}>
                      <Guard theme={theme}>
                        <Backdrop />
                      </Guard>
                    </ShotContext.Provider>
                  </SlideContext.Provider>
                </div>
              )}
              <LayoutGroup>
                <AnimatePresence initial={false} custom={place.direction}>
                  {current && (
                    <motion.div
                      key={place.slide}
                      custom={place.direction}
                      variants={{
                        enter: motionOf.enter,
                        center: motionOf.center,
                        exit: motionOf.exit,
                      }}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      style={{
                        position: 'absolute',
                        inset: 0,
                        transformStyle: 'preserve-3d',
                      }}
                    >
                      <SlideContext.Provider value={state}>
                        <ShotContext.Provider value={shot}>
                          <Guard theme={theme}>{current.render(state)}</Guard>
                        </ShotContext.Provider>
                      </SlideContext.Provider>
                    </motion.div>
                  )}
                </AnimatePresence>
              </LayoutGroup>
              {deck.slides.length === 0 && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'grid',
                    placeItems: 'center',
                    color: theme.muted,
                    fontSize: 40,
                  }}
                >
                  This deck has no slides yet.
                </div>
              )}
            </div>
          </div>
        </MotionConfig>
      </ModeContext.Provider>
    </ThemeContext.Provider>
  );
}

export const mount = (deck: Deck, id: string) => {
  const params = new URLSearchParams(location.search);
  const mode =
    (['stage', 'preview', 'thumb'] as const).find(
      (each) => each === params.get('mode'),
    ) ?? 'stage';
  const start = {
    slide: Number(params.get('slide') ?? 0),
    step: Number(params.get('step') ?? 0),
  };
  document.documentElement.style.background =
    deck.theme?.background ?? defaultTheme.background;
  document.body.style.margin = '0';
  const root = document.getElementById('deck');
  if (root === null) return;
  createRoot(root).render(
    <StrictMode>
      <Player deck={deck} id={id} mode={mode} start={start} />
    </StrictMode>,
  );
};
