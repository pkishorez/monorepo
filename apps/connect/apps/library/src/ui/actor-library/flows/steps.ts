import { Act, Flow, Locator } from '@kestack/kabuki/fake';
import {
  connect,
  fakeComputers,
  programs,
  youtube,
} from '../../../fakes/index.ts';
import { Library } from '../index.ts';

const { label, role, text } = Locator;

const button = (name: string) => role('button', { name });

const press = (name: string) => Act.click(button(name));

const [macbook] = fakeComputers;

const TITLE = 'Keeping bees';

const HALFWAY = 'Downloading 50%';

const SHORTER = '0:27 · 12 sec shorter';

const FAILED = 'Couldn’t download it';

const facts = {
  added: 'a video',
  underWay: 'a video on its way',
  ready: 'a video that is ready',
  failed: 'a video that failed',
  noTool: 'no yt-dlp on the Computers',
};

const list = Flow.place(
  Library,
  'the list of videos',
  ({ model }) => !model.isVideoOpen,
);

const video = Flow.place(
  Library,
  'the page of a video',
  ({ model }) => model.isVideoOpen,
);

const adds = [
  press('Add a video'),
  Act.type(label('YouTube link'), 'https://youtu.be/jNQXAC9IVRw'),
  press('Add video'),
];

export const opensLibrary = Flow.opens(
  'Opens Library, with nothing in it yet',
  {
    at: list,
    do: [youtube.do.Hold({ call: 'download' })],
    see: [text('No videos yet'), button('Add a video')],
  },
);

export const opensWithoutTool = Flow.opens(
  'Opens Library, and the Computers have no yt-dlp',
  {
    at: list,
    do: [
      programs.do.SetTool({ tool: 'yt-dlp', now: 'Missing' }),
      youtube.do.LoseTool({ tool: 'yt-dlp', state: 'Missing' }),
    ],
    see: [text('No videos yet')],
    gives: [facts.noTool],
  },
);

export const addsBees = list.step('Adds a video', {
  about: 'It is looked up, and then downloaded',
  do: adds,
  see: [text(TITLE), text(HALFWAY)],
  unless: [facts.added, facts.noTool],
  gives: [facts.added, facts.underWay],
});

export const isMade = list.step('The video is made ready', {
  about: 'It is downloaded, listened to, shortened and summed up',
  do: [youtube.do.LetGo()],
  see: [text(HALFWAY).absent(), text(SHORTER)],
  ends: [facts.underWay],
  gives: [facts.ready],
});

export const downloadBreaks = list.step('The download breaks off', {
  do: [youtube.do.Break({ why: 'YouTube did not answer' }), youtube.do.LetGo()],
  see: [text(FAILED)],
  ends: [facts.underWay],
  gives: [facts.failed],
});

export const triesAgain = list.step('Has it tried again', {
  do: [
    youtube.do.Mend(),
    Act.hold(text(TITLE)),
    Act.click(role('menuitem', { name: 'Try again' })),
  ],
  see: [text(FAILED).absent(), text(SHORTER)],
  ends: [facts.failed],
  gives: [facts.ready],
});

export const addsWithoutTool = list.step('Adds a video, which has to wait', {
  do: adds,
  see: [text('Waiting for yt-dlp'), text(`${macbook.name} needs yt-dlp`)],
  needs: [facts.noTool],
  unless: [facts.added],
  gives: [facts.added],
});

export const installsTool = list.step('Installs yt-dlp, and checks again', {
  do: [
    programs.do.SetTool({ tool: 'yt-dlp', now: 'Ready' }),
    youtube.do.Mend(),
    press('Check again'),
  ],
  see: [text(TITLE), text(SHORTER)],
  needs: [facts.added],
  ends: [facts.noTool],
  gives: [facts.ready],
});

export const opensBees = list.step('Opens the video', {
  do: [Act.click(text(TITLE))],
  to: video,
  see: [text('What you need to keep bees.')],
  needs: [facts.ready],
});

export const readsTranscript = video.step(
  'Reads what is said in it, and what was cut',
  {
    do: [
      press('Transcript'),
      Act.waitFor(text('So um you need a hive and a quiet place.')),
      connect.do.PressBack(),
      Act.click(text('What was cut')),
      Act.waitFor(text('An advert for the Honey Store')),
      connect.do.PressBack(),
    ],
    see: [text('Summary')],
  },
);

export const keepsIt = video.step('Keeps it on this device', {
  do: [press('Keep on this device, 1 MB')],
  see: [button('Remove from this device')],
  gives: ['the video on this device'],
});

export const computersGo = video.step('The Computers go away', {
  do: fakeComputers.map(({ computerId }) => connect.do.GoAway({ computerId })),
  see: [
    text(
      `${macbook.name} can’t be reached. Nothing can be changed until it is back.`,
    ),
    text('This video isn’t on this device.').absent(),
    text('What you need to keep bees.'),
  ],
  needs: ['the video on this device'],
});

export const keepsWhole = video.step('Has nothing cut from it after all', {
  do: [
    press('More'),
    Act.click(role('menuitem', { name: 'Change settings' })),
    Act.click(role('combobox', { name: 'Shorten' })),
    Act.click(role('option', { name: 'Not at all' })),
    press('Save'),
  ],
  see: [text('What was cut').absent()],
});

export const deletesIt = video.step('Deletes it', {
  do: [
    press('More'),
    Act.click(role('menuitem', { name: 'Delete' })),
    press('Delete'),
  ],
  to: list,
  see: [text('No videos yet')],
  ends: [facts.added, facts.ready],
});
