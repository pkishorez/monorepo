import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Effect } from 'effect';
import { AnimatePresence, motion, useMotionValue } from 'motion/react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { GestureProvider } from '@kestack/use-gesture';
import { useFakeMode, useHost } from '../../shared/index.js';
import {
  chosenOf,
  everyOf,
  lineOf,
  messageOf,
  type PageShape,
  refusedOf,
} from '../logic/shared/index.js';
import { Computers } from './computers.js';
import { Drawer } from './drawer.js';
import { Telling } from './message.js';
import { Frame, PageContext } from './shared/index.js';
import { TitleButton } from './title.js';

type BodyProps = ViewPropsOf<typeof PageShape> & {
  readonly about: ReactNode;
  readonly app: ReactNode;
  readonly chat: ReactNode;
};

const LEAVES = { duration: 0.12, ease: 'easeOut' } as const;

const APP_COMES = { duration: 0.2, delay: 0.12, ease: 'easeOut' } as const;

const MESSAGE_COMES = { duration: 0.15, ease: 'easeOut' } as const;

function Stage({ self }: { readonly self: BodyProps }) {
  const { model, send } = self;
  const before = useRef(self._tag);
  const told = before.current === 'Blank';
  useEffect(() => {
    before.current = self._tag;
  }, [self._tag]);
  return (
    <AnimatePresence initial={false}>
      {self._tag === 'Shown' && (
        <motion.div
          key="app"
          initial={told ? { opacity: 0 } : false}
          animate={{ opacity: 1, transition: APP_COMES }}
          exit={{ opacity: 0, transition: LEAVES }}
        >
          {self.app}
        </motion.div>
      )}
      {self._tag === 'Blank' && (
        <motion.div
          key="message"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: MESSAGE_COMES }}
          exit={{ opacity: 0, transition: LEAVES }}
        >
          <Telling
            message={messageOf(self)}
            reloading={model.reloading}
            refused={refusedOf(self, chosenOf(self)?.id ?? null)}
            onPick={() => send({ _tag: 'DrawerOpened', tab: 'computers' })}
            onReload={() =>
              send({
                _tag: 'ReloadAsked',
                computer: chosenOf(self)?.id ?? null,
              })
            }
            onConnect={() => send({ _tag: 'ConnectAsked' })}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Header({
  self,
  covered,
}: {
  readonly self: BodyProps;
  readonly covered: boolean;
}) {
  const { model, send } = self;
  const host = useHost();
  const fake = useFakeMode();
  const chosen = chosenOf(self);
  const line = lineOf(self);
  if (fake.stories !== null)
    return (
      <div className="min-w-0">
        <h1 className="sr-only">{model.title}, in fake mode</h1>
        {fake.stories(
          <TitleButton
            title={model.title}
            line={line}
            fake
            aria-label={`${model.title}, fake mode: pick a story`}
          />,
        )}
      </div>
    );
  return (
    <div className="min-w-0">
      <h1 className="sr-only">{model.title}</h1>
      <p role="status" className="sr-only">
        {line.text}
      </p>
      <Drawer
        title={model.title}
        open={model.drawer.open && !covered}
        tab={model.drawer.tab}
        trigger={<TitleButton title={model.title} line={line} />}
        computers={
          <Computers
            title={model.title}
            computers={everyOf(self)}
            chosen={chosen?.id ?? null}
            reloading={model.reloading}
            refusedOn={(computer) => refusedOf(self, computer)}
            onPick={
              model.shows === 'one'
                ? (computer) => {
                    if (host !== null) Effect.runFork(host.feel('tick'));
                    send({ _tag: 'Picked', computer });
                  }
                : null
            }
            onReload={(computer) => send({ _tag: 'ReloadAsked', computer })}
          />
        }
        about={self.about}
        onOpen={(tab) => {
          if (!model.drawer.open && host !== null)
            Effect.runFork(host.feel('snap'));
          send({ _tag: 'DrawerOpened', tab });
        }}
        onClose={() => send({ _tag: 'DrawerClosed' })}
      />
    </div>
  );
}

export function Body(self: BodyProps) {
  const [end, setEnd] = useState<HTMLElement | null>(null);
  const [under, setUnder] = useState(false);
  const [layers, setLayers] = useState<HTMLElement | null>(null);
  const [covered, setCovered] = useState(false);
  const slid = useMotionValue('0%');
  const computer = chosenOf(self)?.id ?? null;
  const { title } = self.model;
  const { send } = self;
  const parts = useMemo(
    () => ({
      end,
      layers,
      computer,
      slid,
      scrolled: setUnder,
      covered: setCovered,
      chat: {
        label: `Chat about ${title}`,
        open: () => send({ _tag: 'ChatAsked' }),
      },
    }),
    [end, layers, computer, slid, title, send],
  );
  return (
    <GestureProvider>
      <PageContext value={parts}>
        <Frame
          under={under}
          covered={covered}
          slid={slid}
          end={setEnd}
          layers={setLayers}
          title={<Header self={self} covered={covered} />}
        >
          <Stage self={self} />
        </Frame>
        {self.chat}
      </PageContext>
    </GestureProvider>
  );
}
