import { Story } from '@kestack/kabuki/fake';
import type { Story as Written } from '@kestack/kabuki/fake/types';
import type { Instance } from '@kestack/kabuki/types';
import type { PageView, TypedPage } from '../index.js';
import {
  releasedStories,
  updatingStories,
} from '../children/actor-about/stories/index.js';
import {
  chatStories,
  offlineChatStories,
} from '../children/actor-chat/stories/index.js';
import { lineOf, messageOf, placesOf } from '../logic/shared/index.js';

type Page = TypedPage['actor'];

type Seen = Instance<Page>;

const control = (name: string, args: Record<string, unknown> = {}) =>
  Story.control('connect', name, args);

const on = (name: string, computer = 'ada') => control(name, { computer });

const fails = control('PluginFails', {
  computer: 'ada',
  why: 'Docker isn’t running. Start it, then reload.',
});

const starts = control('PluginGetsReady', {
  computer: 'ada',
  line: 'Downloading 40%',
});

const shows = (page: Seen) => page._tag === 'Shown';

const keptOf = (page: Seen) =>
  page.children.about?.data?.installed?.value ?? null;

const keptVersion = (page: Seen) => keptOf(page)?.version ?? null;

const blank = (page: Seen) => page._tag === 'Blank';

const chatOpen = (page: Seen) => page.children.chat.model.open;

const FIRST = 'a1b2c3d4e5f6';

const SECOND = '0f9e8d7c6b5a';

const comesOut = (version: string, note: string, ago: number) =>
  control('ReleaseComesOut', { version, note, ago });

const takes = (computer: string) => on('ComputerTakesRelease', computer);

const says = (page: Seen) =>
  lineOf(page as unknown as Parameters<typeof lineOf>[0]).text;

const troubleOn = (page: Seen, computer: string) =>
  placesOf(page as unknown as Parameters<typeof placesOf>[0]).find(
    ({ id }) => id === computer,
  )?.trouble?.text ?? null;

const tells = (page: Seen) =>
  messageOf(page as unknown as Parameters<typeof messageOf>[0]).about;

const runs = (page: Seen, computer: string) =>
  page.model.session?.computers.find(({ id }) => id === computer)?.version ??
  null;

export const oneStories = (Page: PageView['actor']): ReadonlyArray<Written> => {
  const story = Story.for(Page as Page);
  const picks = (computer: string) => story.send({ _tag: 'Picked', computer });
  const reload = story.send({ _tag: 'ReloadAsked', computer: 'ada' });
  return [
    story('Opens an app on several Computers', {
      expect: (page) => shows(page) && page.model.picked === 'ada',
      next: [
        story('opens the drawer', {
          steps: [story.send({ _tag: 'DrawerOpened', tab: 'computers' })],
          expect: (page) => page.model.drawer.open,
          next: [
            story('picks Studio', {
              steps: [picks('studio')],
              expect: (page) =>
                shows(page) &&
                page.model.picked === 'studio' &&
                !page.model.drawer.open,
            }),
            story('picks Basement NAS, which was never seen here', {
              steps: [picks('nas')],
              expect: (page) => blank(page) && page.model.picked === 'nas',
              next: [
                story('Basement NAS comes back', {
                  steps: [on('ComputerComesBack', 'nas')],
                  expect: shows,
                }),
              ],
            }),
            story('looks at About', {
              steps: [story.send({ _tag: 'DrawerOpened', tab: 'about' })],
              expect: (page) => page.children.about !== undefined,
              next: [
                story('reads what the agent knows of it', {
                  steps: [
                    story.send('about', {
                      _tag: 'NotesOpened',
                      reading: 'skill',
                    }),
                  ],
                  expect: (page) =>
                    page.children.about?.model.reading === 'skill' &&
                    page.children.about.data?.notes?.value?._tag === 'Read',
                }),
                story('asks to clear, then keeps it', {
                  steps: [
                    story.send('about', { _tag: 'ClearAsked' }),
                    story.send('about', { _tag: 'ClearCancelled' }),
                  ],
                  expect: (page) =>
                    page.children.about?.model.confirming === false,
                }),
                story('runs from a page this phone downloaded', {
                  steps: [control('OpensOnPhone', { version: '1.2.0' })],
                  expect: (page) => keptVersion(page) === '1.2.0',
                  next: [
                    story('checks for updates while its door serves 1.3.0', {
                      steps: [
                        control('DoorServesVersion', { version: '1.3.0' }),
                        story.send('about', { _tag: 'UpdateCheckAsked' }),
                      ],
                      expect: (page) => keptOf(page)?.newer === '1.3.0',
                      next: [
                        story('updates now', {
                          steps: [story.send('about', { _tag: 'UpdateAsked' })],
                          expect: (page) => keptVersion(page) === '1.3.0',
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
        story('Ada-MacBook goes away', {
          steps: [on('ComputerGoesAway')],
          expect: (page) =>
            shows(page) && page.model.session?.computers[0]?.online === false,
          next: [
            story('it comes back', {
              steps: [on('ComputerComesBack')],
              expect: shows,
            }),
            story('every Computer is away', {
              steps: [on('ComputerGoesAway', 'studio')],
              expect: shows,
            }),
          ],
        }),
        story('the phone goes offline', {
          steps: [control('PhoneGoesOffline')],
          expect: (page) => shows(page) && page.model.reach._tag === 'Offline',
          next: [
            story('it is back online', {
              steps: [control('ConnectAnswers')],
              expect: (page) =>
                shows(page) && page.model.reach._tag === 'Answers',
            }),
          ],
        }),
      ],
    }),
    story('Opens an app to ask its agent', {
      expect: shows,
      next: [
        story('taps the chat button', {
          steps: [story.send({ _tag: 'ChatAsked' })],
          expect: chatOpen,
          next: [story.child('chat', chatStories)],
        }),
        story('the phone goes offline', {
          steps: [control('PhoneGoesOffline')],
          expect: (page) => page.model.reach._tag === 'Offline',
          next: [
            story('taps the chat button', {
              steps: [story.send({ _tag: 'ChatAsked' })],
              expect: chatOpen,
              next: [story.child('chat', offlineChatStories)],
            }),
          ],
        }),
      ],
    }),
    story('Opens an app Connect publishes', {
      steps: [
        comesOut(FIRST, 'Sorts by date.', 7200),
        takes('ada'),
        takes('studio'),
      ],
      expect: (page) =>
        shows(page) &&
        runs(page, 'ada') === FIRST &&
        says(page) === 'Ada-MacBook',
      next: [
        story('looks at About', {
          steps: [story.send({ _tag: 'DrawerOpened', tab: 'about' })],
          expect: (page) => page.children.about !== undefined,
          next: [story.child('about', releasedStories)],
        }),
        story('Connect publishes a new release', {
          steps: [comesOut(SECOND, 'Keeps what is done.', 40)],
          expect: (page) => shows(page) && says(page) === 'Updating…',
          next: [
            story('looks at About', {
              steps: [story.send({ _tag: 'DrawerOpened', tab: 'about' })],
              expect: (page) =>
                page.children.about !== undefined && says(page) === 'Updating…',
              next: [story.child('about', updatingStories)],
            }),
            story('Ada-MacBook takes it', {
              steps: [takes('ada')],
              expect: (page) =>
                shows(page) &&
                runs(page, 'ada') === SECOND &&
                says(page) === 'Ada-MacBook',
            }),
            story('Ada-MacBook goes away', {
              steps: [on('ComputerGoesAway')],
              expect: (page) => says(page) === 'Ada-MacBook is away',
            }),
          ],
        }),
      ],
    }),
    story('Opens an app whose Computers need an update', {
      steps: [on('ComputerNeedsUpdate'), on('ComputerNeedsUpdate', 'studio')],
      expect: (page) => blank(page) && tells(page) === 'outdated',
      next: [
        story('Ada-MacBook updates', {
          steps: [on('ComputerUpdates')],
          expect: (page) => shows(page) && says(page) === 'Ada-MacBook',
        }),
      ],
    }),
    story('Opens an app that isn’t working', {
      steps: [fails],
      expect: (page) => shows(page) && page.model.picked === 'studio',
      next: [
        story('picks Ada-MacBook, where it failed', {
          steps: [picks('ada')],
          expect: blank,
          next: [
            story('reloads it', {
              steps: [reload],
              expect: (page) => shows(page) && !page.model.reloading,
            }),
            story('reloads it, and is refused', {
              steps: [
                control('ReloadsFail', { why: 'Update Connect there first.' }),
                reload,
              ],
              expect: (page) =>
                blank(page) &&
                page.model.refused.some(({ computer }) => computer === 'ada'),
            }),
            story('it gets ready there', {
              steps: [starts],
              expect: blank,
              next: [
                story('it is ready', {
                  steps: [on('PluginRuns')],
                  expect: shows,
                }),
              ],
            }),
          ],
        }),
      ],
    }),
    story('Opens an app with no Computer online', {
      steps: [on('ComputerGoesAway'), on('ComputerGoesAway', 'studio')],
      expect: blank,
      next: [
        story('Ada-MacBook comes back', {
          steps: [on('ComputerComesBack')],
          expect: shows,
        }),
        story('the app is stopped on Ada-MacBook', {
          steps: [on('PluginStopped')],
          expect: blank,
        }),
      ],
    }),
    story('Opens an app that is on no Computer', {
      steps: [
        on('PluginTurnedOff'),
        on('PluginTurnedOff', 'studio'),
        on('PluginTurnedOff', 'nas'),
      ],
      expect: (page) =>
        blank(page) && page.model.session?.computers.length === 0,
    }),
    story('Opens an app for the first time, offline', {
      steps: [control('PhoneGoesOffline')],
      expect: blank,
      next: [
        story('the phone is back online', {
          steps: [control('ConnectAnswers')],
          expect: shows,
        }),
      ],
    }),
    story('Opens an app while Connect isn’t answering', {
      steps: [control('ConnectStopsAnswering')],
      expect: blank,
      next: [
        story('Connect answers', {
          steps: [control('ConnectAnswers')],
          expect: shows,
        }),
      ],
    }),
    story('Opens an app while Connect is slow', {
      steps: [control('ConnectSlowsDown')],
      expect: (page) => page._tag === 'Opening' || blank(page),
      next: [
        story('Connect answers', {
          steps: [control('ConnectAnswers')],
          expect: shows,
        }),
      ],
    }),
  ];
};

export const allStories = (Page: PageView['actor']): ReadonlyArray<Written> => {
  const story = Story.for(Page as Page);
  return [
    story('Opens an app that shows every Computer together', {
      expect: (page) => shows(page) && page.model.picked === null,
      next: [
        story('Studio goes away too', {
          steps: [on('ComputerGoesAway', 'studio')],
          expect: shows,
        }),
        story('Studio needs an update', {
          steps: [on('ComputerNeedsUpdate', 'studio')],
          expect: (page) =>
            shows(page) &&
            troubleOn(page, 'studio') === 'Update required on Studio',
        }),
        story('it stops working on Ada-MacBook', {
          steps: [fails],
          expect: shows,
          next: [
            story('reloads it', {
              steps: [story.send({ _tag: 'ReloadAsked', computer: 'ada' })],
              expect: (page) => !page.model.reloading,
            }),
          ],
        }),
      ],
    }),
    story('Opens it with no Computer online', {
      steps: [on('ComputerGoesAway'), on('ComputerGoesAway', 'studio')],
      expect: blank,
    }),
    story('Opens an app Connect publishes, on every Computer', {
      steps: [
        on('ComputerComesBack', 'nas'),
        comesOut(FIRST, 'Sorts by date.', 7200),
        takes('ada'),
        takes('studio'),
        takes('nas'),
      ],
      expect: (page) => shows(page) && says(page) === '3 Computers',
      next: [
        story('Connect publishes a new release', {
          steps: [comesOut(SECOND, 'Keeps what is done.', 40)],
          expect: (page) => says(page) === 'Updating on 3 Computers…',
          next: [
            story('Ada-MacBook and Studio take it', {
              steps: [takes('ada'), takes('studio')],
              expect: (page) => says(page) === 'Updating on Basement NAS…',
              next: [
                story('Basement NAS takes it', {
                  steps: [takes('nas')],
                  expect: (page) => says(page) === '3 Computers',
                }),
              ],
            }),
            story('Studio goes away', {
              steps: [on('ComputerGoesAway', 'studio')],
              expect: (page) => says(page) === 'Studio is away',
            }),
          ],
        }),
      ],
    }),
  ];
};
