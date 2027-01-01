import { Suspense, lazy } from 'react';
import { Effect, Layer } from 'effect';
import { View } from '@kestack/kabuki/react';
import type { AppRuntime, Attachment } from '@kestack/kabuki/app/types';
import { cn } from '@kestack/web-platform/ui/foundations';
import { linkCalls, makeLink } from './actor-tab/index.ts';
import type { KabukiLink } from './actor-tab/index.ts';
import { answered } from './server/rpc/session/real/index.ts';
import { inPage, startRecorder } from './services/kabuki-session/real/index.ts';
import { inPageLayer, keptFor, loadWorld, OWN } from './over.tsx';
import type { WorldGiven } from './over.tsx';

export { makeLink };
export type { KabukiLink };

export interface ConnectOptions {
  readonly url?: string;
  readonly name?: string;
  readonly environment?: string;
  readonly token?: string;
  readonly world?: WorldGiven;
  readonly link?: KabukiLink;
}

const stopped = () => {};

export const connect =
  (options: ConnectOptions = {}): Attachment =>
  (app) => {
    if (typeof globalThis.WebSocket !== 'function') return stopped;
    const { world, link = makeLink(), ...given } = options;
    const asked = Object.fromEntries(
      Object.entries(given).filter(([, value]) => value !== undefined),
    );
    const loaded = Effect.runSync(Effect.cached(loadWorld(world)));
    const answers = Layer.unwrap(
      Effect.map(loaded, (given) => {
        startRecorder(app);
        return answered.pipe(
          Layer.provide(inPage(app, given, linkCalls(link))),
        );
      }),
    );
    link.root.send({
      _tag: 'Attached',
      served: { app, kind: 'Page', isOnFakes: world !== undefined, answers },
      asked,
      page: globalThis.location?.href ?? '',
      isBuild: import.meta.env?.PROD === true,
    });
    return () => void link.root.send({ _tag: 'Detached' });
  };

const panelFor = keptFor();

export interface KabukiPanelProps {
  readonly runtime: AppRuntime;
  readonly className?: string;
}

export function KabukiPanel({ runtime, className }: KabukiPanelProps) {
  const Panel = panelFor(runtime, () =>
    lazy(async () => {
      const [{ PanelView }, session] = await Promise.all([
        import('./actor-panel/index.ts'),
        inPageLayer(runtime),
      ]);
      return {
        default: View.app(PanelView, {
          layer: session,
          name: `${OWN}${runtime.name}`,
        }),
      };
    }),
  );
  return (
    <div
      className={cn(
        'flex h-full min-h-0 flex-col overflow-hidden bg-popover text-popover-foreground',
        className,
      )}
    >
      <Suspense fallback={null}>
        <Panel />
      </Suspense>
    </div>
  );
}
