import { Effect, Stream } from 'effect';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import type { ViewOf } from '@kestack/kabuki/react/types';
import type { AnyActor, Instance } from '@kestack/kabuki/types';
import { Computers, Picked } from '../shared/index.js';
import { Saved } from '../shared/index.js';
import type {
  AnyAction,
  AnyDefinition,
} from '@kestack/connect-plugin-contract';
import type { AnyCard } from '../shared/index.js';
import { About, AboutView } from './children/actor-about/index.js';
import { chatOf } from './children/actor-chat/index.js';
import {
  chatTargetOf,
  givenOf,
  initOf,
  PageShape,
  type Place,
  placesOf,
  releaseOf,
  savedArgsOf,
  servedOf,
  type Shows,
  updatingNamesOf,
  updates,
  workers,
} from './logic/index.js';
import { Body } from './view/index.js';

interface Given {
  readonly one: {
    readonly computer: Place;
    readonly computers: ReadonlyArray<Place>;
  };
  readonly all: { readonly computers: ReadonlyArray<Place> };
}

export type AppOf<A extends AnyActor, S extends Shows> = [
  Instance<A>['props'],
] extends [void]
  ? ViewOf<A>
  : Given[S] extends Instance<A>['props']
    ? ViewOf<A>
    : never;

interface PageOptions {
  readonly title: string;
  readonly shows: Shows;
  readonly App: ViewOf<AnyActor>;
  readonly definition: AnyDefinition;
  readonly cards: ReadonlyMap<string, AnyCard>;
}

// @internal
export const makePage = (options: PageOptions) => {
  const { App } = options;
  const { Chat, ChatView } = chatOf({
    actions: options.definition.actions as ReadonlyArray<AnyAction>,
    cards: options.cards,
  });
  const Page = PageShape.build({
    init: initOf(options),
    on: updates,
    workers,
    data: {
      computers: Computers.read(() => ({})),
      picked: Picked.read(() => ({})),
      saved: {
        args: savedArgsOf,
        read: ({ args, set }) =>
          Effect.flatMap(Saved, ({ among }) =>
            Stream.runForEach(among(args.computers), set),
          ),
      },
    },
    children: {
      chat: Actor.child(Chat, {
        props: (data) => ({
          title: data.model.title,
          target: chatTargetOf(data),
          asked: data.model.chatAsked,
        }),
      }),
      about: Actor.child(About, {
        while: ({ model }) => model.drawer.tab === 'about',
        props: (data) => ({
          title: data.model.title,
          device: data.model.device,
          names: placesOf(data).map(({ id, name }) => ({ id, name })),
          served: servedOf(data),
          release: releaseOf(data),
          updating: updatingNamesOf(data),
          computer: chatTargetOf(data),
        }),
      }),
    },
    states: {
      Shown: {
        children: {
          app: Actor.child(App.actor, {
            props: givenOf,
            emits: {
              ComputerPicked: ({
                computer,
              }: {
                readonly computer: string;
              }) => ({
                _tag: 'Picked' as const,
                computer,
              }),
            },
          } as never),
        },
      },
    },
  });
  return View.make(Page, (self) => (
    <Body
      {...self}
      chat={<ChatView instance={self.children.chat} />}
      about={
        self.children.about === undefined ? null : (
          <AboutView instance={self.children.about} />
        )
      }
      app={
        self._tag === 'Shown' ? (
          <App instance={self.children.app as never} />
        ) : null
      }
    />
  ));
};

// @internal
export type TypedPage = ReturnType<typeof makePage>;

export type PageView = ViewOf<AnyActor>;

export const pageOf = (options: PageOptions): PageView =>
  makePage(options) as unknown as PageView;
