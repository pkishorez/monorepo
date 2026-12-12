import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import type { PageView } from '../index.js';

type Page = PageView['actor'];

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

export const oneStories = (Page: Page) => {
  const story = Story.for(Page);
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

export const allStories = (Page: Page) => {
  const story = Story.for(Page);
  return [
    story('Opens an app that shows every Computer together', {
      expect: (page) => shows(page) && page.model.picked === null,
      next: [
        story('Studio goes away too', {
          steps: [on('ComputerGoesAway', 'studio')],
          expect: shows,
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
  ];
};
