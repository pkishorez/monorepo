import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Items } from '../index.ts';

const story = Story.for(Items);

const newVideo = (id: string, savedAt: number) => ({
  id,
  kind: 'video' as const,
  want: 'download' as const,
  url: `https://vimeo.com/${id}`,
  title: `Video ${id}`,
  source: 'vimeo.com',
  about: '',
  picture: null,
  framed: false,
  next: true,
  folder: null,
  placedAt: savedAt,
  watched: 0,
  savedAt,
  readyAt: null,
  state: 'queued' as const,
  progress: 0,
  error: null,
  duration: null,
  language: null,
  file: null,
  size: null,
  edit: null,
});

const shelf = (control: string) => Story.control('shelf', control, {});

const saved = (id: string, savedAt = 10, link = `vimeo.com/${id}`) =>
  story.send({ _tag: 'Saved', row: newVideo(id, savedAt), link });

const item = (items: Instance<typeof Items>, id: string) =>
  items.children.items.find((each) => each.key === id);

const is = (items: Instance<typeof Items>, id: string, tag: string) =>
  item(items, id)?._tag === tag;

export const stories = [
  story('Opens with nothing saved', {
    expect: (items) =>
      items._tag === 'Open' && items.children.items.length === 0,
    next: [
      story('saves a video, which downloads', {
        steps: [saved('one')],
        expect: (items) =>
          is(items, 'one', 'Ready') &&
          item(items, 'one')?.model.row.file === 'items/one/video.mp4',
        next: [
          story('removes it', {
            steps: [story.send('items', 'one', { _tag: 'RemoveAsked' })],
            expect: (items) => items.children.items.length === 0,
          }),
          story('asks to arrange it while arranging holds', {
            about: 'An arrangement holds the Item until its Worker is done.',
            steps: [
              shelf('ArrangeHolds'),
              story.send('items', 'one', {
                _tag: 'ArrangeAsked',
                ticket: 't',
                asked: { _tag: 'Want', want: 'summary' },
              }),
            ],
            expect: (items) => is(items, 'one', 'Arranging'),
            next: [
              story('removes it', {
                about:
                  'The removal waits for the arrangement, so no file is written into a folder already gone.',
                steps: [story.send('items', 'one', { _tag: 'RemoveAsked' })],
                expect: (items) =>
                  is(items, 'one', 'Arranging') &&
                  item(items, 'one')?.model.asked.length === 1,
                next: [
                  story('the arrangement ends', {
                    steps: [shelf('ArrangeGoesOn')],
                    expect: (items) => items.children.items.length === 0,
                  }),
                ],
              }),
              story('the arrangement ends', {
                steps: [shelf('ArrangeGoesOn')],
                expect: (items) =>
                  is(items, 'one', 'Ready') &&
                  item(items, 'one')?.model.row.want === 'summary',
              }),
            ],
          }),
        ],
      }),
      story('saves the same link twice', {
        steps: [saved('one'), saved('again', 20, 'vimeo.com/one')],
        expect: (items) =>
          items.children.items.length === 1 &&
          items.model.links['vimeo.com/one'] === 'one',
      }),
    ],
  }),
  story('Opens while downloads hold', {
    steps: [shelf('FetchHolds')],
    expect: (items) => items._tag === 'Open',
    next: [
      story('saves two videos', {
        about: 'One downloads at a time; the newer one waits its turn.',
        steps: [saved('one', 10), saved('two', 20)],
        expect: (items) =>
          is(items, 'one', 'Downloading') && is(items, 'two', 'Queued'),
        next: [
          story('the download fails', {
            steps: [shelf('FetchFails')],
            expect: (items) =>
              is(items, 'one', 'Failed') && is(items, 'two', 'Failed'),
          }),
          story('the downloader breaks', {
            about:
              'A defect ends the Item Failed and frees the turn, never stuck.',
            steps: [shelf('FetchBreaks')],
            expect: (items) =>
              is(items, 'one', 'Failed') &&
              is(items, 'two', 'Failed') &&
              items.model.downloads.running.length === 0,
          }),
          story('downloads go on', {
            steps: [shelf('FetchGoesOn')],
            expect: (items) =>
              is(items, 'one', 'Ready') && is(items, 'two', 'Ready'),
          }),
        ],
      }),
    ],
  }),
  story('Opens after it crashed while Downloading', {
    about:
      'A row left downloading is queued again as the library comes back, and downloads from the start.',
    steps: [shelf('FetchHolds'), shelf('LeftDownloading')],
    expect: (items) =>
      is(items, 'left', 'Downloading') &&
      item(items, 'left')?.model.row.progress === 0.5,
    next: [
      story('the download ends', {
        steps: [shelf('FetchGoesOn')],
        expect: (items) => is(items, 'left', 'Ready'),
      }),
    ],
  }),
  story('Opens after it crashed while Trimming', {
    about: 'A trim left working is queued again and runs from the start.',
    steps: [shelf('TrimHolds'), shelf('LeftTrimming')],
    expect: (items) =>
      item(items, 'trimmed')?.model.row.edit?.state === 'working' &&
      items.model.trims.running.includes('trimmed'),
    next: [
      story('the trim ends', {
        steps: [shelf('TrimGoesOn')],
        expect: (items) =>
          item(items, 'trimmed')?.model.row.edit?.state === 'ready',
      }),
      story('the trimmer breaks', {
        about: 'A defect fails the trim with why, never stuck.',
        steps: [shelf('TrimBreaks')],
        expect: (items) =>
          item(items, 'trimmed')?.model.row.edit?.state === 'failed' &&
          items.model.trims.running.length === 0,
      }),
    ],
  }),
  story('Opens while the download tools are missing', {
    steps: [shelf('ToolsMissing')],
    expect: (items) => items._tag === 'Missing',
    next: [
      story('saves a video', {
        about: 'It is kept and waits; nothing downloads without the tools.',
        steps: [saved('one')],
        expect: (items) =>
          items._tag === 'Missing' && is(items, 'one', 'Queued'),
      }),
    ],
  }),
  story('Opens while the tools check breaks', {
    about: 'It says the tools could not be checked, and checks again later.',
    steps: [shelf('CheckBreaks')],
    expect: (items) => items._tag === 'Unchecked',
  }),
  story('Breaks when its rows will not load', {
    steps: [shelf('LoadBreaks')],
    expect: (items) => items._tag === 'Broken',
  }),
];
