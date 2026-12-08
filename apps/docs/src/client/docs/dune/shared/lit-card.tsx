import { useMemo, useState, type CSSProperties } from 'react';
import { lighting } from '@kestack/dune';
import {
  HtmlCanvas,
  Lamp,
  useDuneSupport,
  type LightSource,
} from '@kestack/dune/react';

/*
 * The example dune's docs pages show: a small form drawn through dune on
 * a dark stage, its button a Lamp, so each page can be tried where it is
 * read. A page can pick what moves the light, offer a picker for it, and
 * colour the Lamps. Under it, a line says how this browser draws it.
 */

const FLOOR = '#0b0d11';

const SOURCES: ReadonlyArray<{
  readonly name: string;
  readonly source: LightSource;
}> = [
  { name: 'auto', source: 'auto' },
  { name: 'pointer', source: 'pointer' },
  { name: 'tilt', source: 'tilt' },
  { name: '{ x: 0.2, y: 0.2 }', source: { x: 0.2, y: 0.2 } },
  { name: 'off', source: 'off' },
];

const stage: CSSProperties = { background: FLOOR, colorScheme: 'dark' };

export function LitCard({
  light = 'auto',
  pick = false,
  lamps = ['#f67f2f'],
  caption,
}: {
  readonly light?: LightSource;
  /** Shows a picker for what moves the light. */
  readonly pick?: boolean;
  /** One Lamp per colour, in a row. */
  readonly lamps?: ReadonlyArray<string>;
  readonly caption?: string;
}) {
  const [picked, setPicked] = useState(0);
  const source = pick ? SOURCES[picked]!.source : light;
  const effect = useMemo(() => lighting({ floor: FLOOR }), []);
  return (
    <figure className="not-prose my-6">
      <div
        style={stage}
        className="overflow-hidden rounded-2xl border border-border"
      >
        <div className="h-72">
          <HtmlCanvas
            effect={effect}
            light={source}
            contentClassName="grid place-items-center p-6"
          >
            <form
              onSubmit={(event) => event.preventDefault()}
              className="w-full max-w-xs space-y-3 rounded-xl border border-white/10 bg-[#1a1d24] p-4 text-[#e8eaf0]"
            >
              <p className="text-sm font-semibold">Deploy</p>
              <input
                aria-label="Project"
                defaultValue="aurora"
                className="h-9 w-full rounded-lg border border-white/10 bg-[#11141a] px-3 text-sm outline-none focus-visible:border-white/30"
              />
              <div className="flex gap-2">
                {lamps.map((color) => (
                  <Lamp key={color} color={color} intensity={1.3}>
                    <button
                      type="submit"
                      style={{ background: color }}
                      className="h-9 rounded-lg px-3 text-sm font-semibold text-[#1a1208]"
                    >
                      Ship
                    </button>
                  </Lamp>
                ))}
              </div>
            </form>
          </HtmlCanvas>
        </div>
        {pick && (
          <div
            role="radiogroup"
            aria-label="What moves the light"
            className="flex flex-wrap gap-1.5 border-t border-white/10 p-3"
          >
            {SOURCES.map((each, index) => (
              <button
                key={each.name}
                type="button"
                role="radio"
                aria-checked={picked === index}
                onClick={() => setPicked(index)}
                className="h-8 rounded-full border border-white/10 px-3 font-mono text-[12px] text-white/60 transition-colors duration-150 hover:text-white aria-checked:border-white/40 aria-checked:text-white pointer-coarse:h-10"
              >
                {each.name}
              </button>
            ))}
          </div>
        )}
      </div>
      <figcaption className="mt-2 text-[13px] text-pretty text-muted-foreground">
        <Support />
        {caption && <> {caption}</>}
      </figcaption>
    </figure>
  );
}

function Support() {
  const support = useDuneSupport();
  if (support === 'canvas') return <>Drawn through dune.</>;
  if (support === 'plain')
    return (
      <>Your browser can’t run dune, so this is its plain HTML fallback.</>
    );
  return null;
}
