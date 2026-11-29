import { Fragment } from 'react';
import type {
  Swatch,
  Theme,
  TokenGroup,
} from '@kestack/web-platform/ui-v2/foundations';
import { Value } from './value.tsx';

/*
 * One color, as a card: the color itself, large, first; then its name,
 * what it is and where it is used; last, in small print, the class to
 * type and the value it has in the theme shown. A fill shows its text on
 * it; a line is drawn as the edge, field or ring it is.
 */

const var_ = (name: string) => `var(--${name})`;

function Fill({
  swatch,
  wide,
}: {
  readonly swatch: Swatch;
  readonly wide: boolean;
}) {
  return (
    <div
      className={`flex items-end justify-between gap-3 border-b border-border p-4 ${wide ? 'h-36 sm:h-auto sm:min-h-44 sm:border-r sm:border-b-0' : 'h-32'}`}
      style={{
        background: var_(swatch.token),
        ...(swatch.text ? { color: var_(swatch.text) } : {}),
      }}
    >
      {swatch.text && (
        <>
          <span className="text-4xl font-semibold tracking-tight">Aa</span>
          <span className="text-xs font-medium opacity-75">{swatch.title}</span>
        </>
      )}
    </div>
  );
}

function Line({ swatch }: { readonly swatch: Swatch }) {
  const surface = var_(swatch.surface ?? 'background');
  const line = var_(swatch.token);
  return (
    <div
      className="flex h-32 items-center justify-center border-b border-border p-4"
      style={{ background: surface }}
    >
      {swatch.token.endsWith('ring') ? (
        <span
          className="rounded-md px-4 py-2 text-sm font-medium"
          style={{
            boxShadow: `0 0 0 2px ${surface}, 0 0 0 4px ${line}`,
            color: var_(
              swatch.surface ? `${swatch.surface}-foreground` : 'foreground',
            ),
          }}
        >
          Focused
        </span>
      ) : swatch.token === 'input' ? (
        <span
          className="w-full max-w-48 rounded-md px-3 py-2 text-sm text-muted-foreground"
          style={{ border: `1px solid ${line}` }}
        >
          Type here…
        </span>
      ) : (
        <span
          className="w-full max-w-48 overflow-hidden rounded-md"
          style={{ border: `1px solid ${line}` }}
        >
          {[0, 1, 2].map((row) => (
            <span
              key={row}
              className="block h-6"
              style={row > 0 ? { borderTop: `1px solid ${line}` } : {}}
            />
          ))}
        </span>
      )}
    </div>
  );
}

function Uses({ uses }: { readonly uses: ReadonlyArray<string> }) {
  return (
    <ul aria-label="Used for" className="flex flex-wrap gap-1.5">
      {uses.map((use) => (
        <li
          key={use}
          className="rounded-full border border-border px-2 py-0.5 text-xs text-foreground/80"
        >
          {use}
        </li>
      ))}
    </ul>
  );
}

/** A class name that wraps only after a hyphen, never inside a word. */
const breakable = (utility: string) =>
  utility.split('-').map((part, index) => (
    <Fragment key={index}>
      {index > 0 && (
        <>
          -<wbr />
        </>
      )}
      {part}
    </Fragment>
  ));

/** The classes and values in small print: what to type, then what it is. */
function Specs({
  swatch,
  kind,
  theme,
}: {
  readonly swatch: Swatch;
  readonly kind: TokenGroup['kind'];
  readonly theme: Theme;
}) {
  const rows: ReadonlyArray<readonly [string, string, string]> = [
    [
      kind === 'line' ? 'line' : 'fill',
      kind === 'line'
        ? `${swatch.token.endsWith('ring') ? 'ring' : 'border'}-${swatch.token}`
        : `bg-${swatch.token}`,
      swatch.token,
    ],
    ...(swatch.text
      ? [['text', `text-${swatch.text}`, swatch.text] as const]
      : []),
  ];
  return (
    <dl className="mt-auto grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-2 gap-y-2 border-t border-border pt-3 font-mono text-[11px]">
      {rows.map(([role, utility, name]) => (
        <div key={role} className="contents">
          <dt className="text-muted-foreground">{role}</dt>
          <dd className="flex min-w-0 flex-col">
            <span className="text-foreground">{breakable(utility)}</span>
            <Value name={name} theme={theme} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function SwatchCard({
  swatch,
  kind,
  theme,
  wide = false,
}: {
  readonly swatch: Swatch;
  readonly kind: TokenGroup['kind'];
  readonly theme: Theme;
  readonly wide?: boolean;
}) {
  return (
    <article
      className={`flex flex-col overflow-hidden rounded-xl border border-border bg-background ${wide ? 'sm:col-span-full sm:grid sm:grid-cols-2' : ''}`}
    >
      {kind === 'line' ? (
        <Line swatch={swatch} />
      ) : (
        <Fill swatch={swatch} wide={wide} />
      )}
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="space-y-1">
          <h4 className="font-semibold tracking-tight">{swatch.title}</h4>
          <p className="text-sm text-muted-foreground">{swatch.what}</p>
        </div>
        <Uses uses={swatch.uses} />
        <Specs swatch={swatch} kind={kind} theme={theme} />
      </div>
    </article>
  );
}
