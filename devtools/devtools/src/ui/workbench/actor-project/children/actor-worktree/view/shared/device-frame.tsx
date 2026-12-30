import type { CSSProperties, ReactNode } from 'react';
import { BROWSER_SIZE } from '../../../../../../../server/workbench/rpc/workbench/contract/index.js';
import type { WorkbenchBrowser } from '../../../../../replica/index.js';

type Kind = WorkbenchBrowser['kind'];

const BEZEL = 12;
const STATUS = 54;
const HOME = 28;
const TITLE = 44;

const { Chrome: WINDOW, Safari: PHONE } = BROWSER_SIZE;

const SIZE = {
  Chrome: { width: WINDOW.width, height: WINDOW.height + TITLE },
  Safari: {
    width: PHONE.width + 2 * BEZEL,
    height: PHONE.height + STATUS + HOME + 2 * BEZEL,
  },
} satisfies Record<Kind, unknown>;

const BAR = '2.75rem';

export const frameShape = (kind: Kind) => SIZE[kind].width / SIZE[kind].height;

export const widthWithin = (kind: Kind, height: string) => {
  const { width, height: drawn } = SIZE[kind];
  const scaled = kind === 'Chrome' ? drawn - TITLE : drawn;
  return `calc((${height} - ${BAR}) * ${width / scaled})`;
};

const unit = (length: number) => `calc(var(--unit) * ${length})`;

const scaledTo = (width: number) =>
  ({ '--unit': `calc(100cqw / ${width})` }) as CSSProperties;

function Page({
  kind,
  children,
}: {
  readonly kind: Kind;
  readonly children: ReactNode;
}) {
  const { width, height } = BROWSER_SIZE[kind];
  return (
    <div
      style={{ aspectRatio: `${width} / ${height}` }}
      className="relative w-full bg-background"
    >
      {children}
    </div>
  );
}

function Window({
  bar,
  children,
}: {
  readonly bar: ReactNode;
  readonly children: ReactNode;
}) {
  const isLive = bar !== undefined;
  const dot = isLive ? '0.625rem' : unit(12);
  return (
    <div
      style={{ ...scaledTo(SIZE.Chrome.width), borderRadius: unit(20) }}
      className="overflow-hidden bg-muted ring-1 ring-foreground/15"
    >
      <div
        style={
          isLive
            ? { height: BAR, gap: '0.5rem', paddingInline: '0.75rem' }
            : { height: unit(TITLE), gap: unit(8), paddingInline: unit(18) }
        }
        className="flex items-center"
      >
        {[0, 1, 2].map((key) => (
          <span
            key={key}
            aria-hidden
            style={{ width: dot, height: dot }}
            className="shrink-0 rounded-full bg-foreground/20"
          />
        ))}
        {bar}
      </div>
      <Page kind="Chrome">{children}</Page>
    </div>
  );
}

function Phone({
  bar,
  children,
}: {
  readonly bar: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div
      style={{
        ...scaledTo(SIZE.Safari.width),
        borderRadius: unit(58),
        padding: unit(BEZEL),
      }}
      className="bg-muted ring-1 ring-foreground/20"
    >
      <div
        style={{ borderRadius: unit(58 - BEZEL) }}
        className="overflow-hidden bg-background"
      >
        <div
          aria-hidden
          style={{ height: unit(STATUS) }}
          className="grid place-items-center"
        >
          <span
            style={{ width: unit(116), height: unit(32) }}
            className="rounded-full bg-muted"
          />
        </div>
        <Page kind="Safari">{children}</Page>
        {bar !== undefined && (
          <div style={{ height: BAR }} className="flex items-center gap-1 px-2">
            {bar}
          </div>
        )}
        <div
          aria-hidden
          style={{ height: unit(HOME) }}
          className="grid place-items-center"
        >
          <span
            style={{ width: unit(134), height: unit(5) }}
            className="rounded-full bg-foreground/40"
          />
        </div>
      </div>
    </div>
  );
}

const FRAMES = { Chrome: Window, Safari: Phone } satisfies Record<
  Kind,
  unknown
>;

export function DeviceFrame({
  kind,
  bar,
  children,
}: {
  readonly kind: Kind;
  readonly bar?: ReactNode;
  readonly children?: ReactNode;
}) {
  const Frame = FRAMES[kind];
  return (
    <div className="@container w-full">
      <Frame bar={bar}>{children}</Frame>
    </div>
  );
}
