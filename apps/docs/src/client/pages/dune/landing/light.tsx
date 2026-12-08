import {
  MousePointer2Icon,
  PinIcon,
  SmartphoneIcon,
  type LucideIcon,
} from 'lucide-react';
import { useDuneSupport, useTilt } from '@kestack/dune/react';
import { Lit } from './lit.tsx';
import { BUTTON, COLUMN, EYEBROW } from './styles.ts';

/*
 * One light for the page, and what moves it: the pointer under a mouse,
 * the phone's tilt in a hand, or a place it stays. On a phone that has to
 * ask first, the way to let the tilt in.
 */

const SOURCES: ReadonlyArray<{
  readonly icon: LucideIcon;
  readonly name: string;
  readonly title: string;
  readonly body: string;
}> = [
  {
    icon: MousePointer2Icon,
    name: 'pointer',
    title: 'Follows the pointer',
    body: 'Under a mouse or a trackpad the light glides after the pointer, and dims to rest when it leaves the window.',
  },
  {
    icon: SmartphoneIcon,
    name: 'tilt',
    title: 'Follows the tilt',
    body: 'On a phone, the light rests where you hold it. Tilt about 25° and it sweeps edge to edge; a finger’s drag takes over while it moves.',
  },
  {
    icon: PinIcon,
    name: '{ x, y }',
    title: 'Or stays put',
    body: 'A place in the window holds the light still, and off leaves only the ambient light and the Lamps.',
  },
];

export function Light() {
  return (
    <section
      id="light"
      aria-labelledby="light-title"
      className="scroll-mt-28 border-t border-(--dn-line)"
    >
      <Lit className={`${COLUMN} py-20`}>
        <p className={EYEBROW}>One light</p>
        <h2
          id="light-title"
          className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-balance text-(--dn-text) sm:text-4xl"
        >
          The pointer on a desk, the tilt in a hand
        </h2>
        <p className="mt-4 max-w-2xl text-base leading-7 text-pretty text-(--dn-text-3)">
          The light lives in the window, not in a canvas, so a page of many
          canvases has one light that passes from each to the next, as this one
          does.{' '}
          <code className="font-mono text-[0.9em] text-(--dn-text-2)">
            light=&quot;auto&quot;
          </code>{' '}
          picks what moves it.
        </p>
        <ol className="mt-10 grid gap-4 md:grid-cols-3">
          {SOURCES.map((source) => (
            <li
              key={source.name}
              className="flex flex-col gap-4 rounded-2xl border border-(--dn-line) bg-(--dn-panel) p-6"
            >
              <span className="flex items-center justify-between">
                <span className="grid size-10 place-items-center rounded-xl bg-(--dn-raised) text-(--dn-accent-text)">
                  <source.icon className="size-5" strokeWidth={1.75} />
                </span>
                <code className="font-mono text-xs text-(--dn-text-4)">
                  {source.name}
                </code>
              </span>
              <h3 className="text-base font-semibold tracking-tight text-(--dn-text)">
                {source.title}
              </h3>
              <p className="text-sm leading-6 text-pretty text-(--dn-text-3)">
                {source.body}
              </p>
            </li>
          ))}
        </ol>
        <AskTilt />
      </Lit>
    </section>
  );
}

/** On a phone that asks first, a button that lets the light follow the tilt. */
function AskTilt() {
  const support = useDuneSupport();
  const tilt = useTilt();
  if (support !== 'canvas') return null;
  if (tilt.state === 'prompt')
    return (
      <button
        type="button"
        onClick={() => void tilt.request()}
        className={`${BUTTON.solid} mt-8`}
      >
        <SmartphoneIcon className="size-4" strokeWidth={2.25} />
        Tilt to light
      </button>
    );
  if (tilt.state === 'denied')
    return (
      <p className="mt-8 text-[13px] text-(--dn-text-3)">
        Motion is off for this site, so a finger’s drag moves the light.
      </p>
    );
  return null;
}
