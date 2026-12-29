import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  changeFailed,
  Computers,
  Files,
  hasManyComputers,
  Things,
  Updates,
} from '@kestack/connect-sdk/ui';
import {
  CheckTools,
  DeleteVideo,
  LastChoice,
  RetryVideo,
  ToolsOn,
  VideoList,
} from '../replica/index.ts';
import { Video, VideoView } from './children/actor-video/index.ts';
import { Picture, PictureView } from './children/shared/actor-picture/index.ts';
import {
  add,
  followThing,
  refreshNotes,
  updateFile,
  showAddDialog,
  showDeleteQuestion,
  showTitleDrawer,
} from './effects.ts';
import { LibraryShape } from './shape.ts';
import {
  filesWanted,
  linkProblem,
  notesWanted,
  openedVideo,
  picturedVideos,
  thingToFollow,
  toolsOn,
  videoKey,
} from './shared/index.ts';
import { Body } from './view/index.ts';

export const Library = LibraryShape.build({
  init: () => ({
    model: { problem: null, opened: null, isVideoOpen: false },
    state: { _tag: 'Listing' },
  }),
  data: {
    computers: Computers.read(),
    release: Updates.read(),
    videos: Computers.readEach(VideoList),
    tools: Computers.readEach(ToolsOn),
    files: Files.read(),
    last: LastChoice.read(() => ({})),
    thing: Things.read(),
  },
  on: {
    CheckAsked: () => ({ command: Updates.check({}) }),
    UpdateAsked: () => ({ command: Updates.start({}) }),
    StopAsked: () => ({ command: Updates.stop({}) }),
    ComputerChosen: ({ computerId }) => ({
      command: Computers.choose({ computerId }),
    }),
    VideoOpened: ({ computerId, videoId }) => ({
      model: {
        problem: null,
        opened: { computerId, videoId },
        isVideoOpen: true,
      },
      command: Things.show({ collection: 'Videos', id: videoId, computerId }),
    }),
    VideoClosed: () => ({
      model: { isVideoOpen: false },
      command: Things.leave({}),
    }),
    ThingFound: ({ computerId, videoId }) => ({
      model: {
        problem: null,
        opened: { computerId, videoId },
        isVideoOpen: true,
      },
    }),
    ThingLeft: () => ({ model: { isVideoOpen: false } }),
    VideoDeleted: ({ computerId, videoId }) => ({
      model: { problem: null, opened: null, isVideoOpen: false },
      command: [
        DeleteVideo.run({ computerId, videoId }, { failed: changeFailed }),
        Things.leave({}),
      ],
    }),
    ToolsChecked: ({ computerId }) => ({
      model: { problem: null },
      command: CheckTools.run({ computerId }, { failed: changeFailed }),
    }),
    RetryAsked: ({ computerId, videoId }) => ({
      model: { problem: null },
      command: RetryVideo.run(
        { computerId, videoId },
        { failed: changeFailed },
      ),
    }),
    AddFailed: ({ why }) => ({ model: { problem: why } }),
    ChangeFailed: ({ why }) => ({ model: { problem: why } }),
    NoticeGone: () => ({ model: { problem: null } }),
  },
  workers: {
    thing: { each: thingToFollow, run: followThing },
    notes: { each: notesWanted, run: refreshNotes },
    files: { each: filesWanted, run: updateFile },
  },
  children: {
    video: Actor.child(Video, {
      each: openedVideo,
      key: videoKey,
      props: (self) => ({
        computer: self.row.computer,
        namesComputer: hasManyComputers(self.data.computers.value),
        video: self.row.row,
        files: self.data.files.value ?? [],
        tools: toolsOn(self, self.row.computer.computerId),
        isOpen: self.model.isVideoOpen,
      }),
      emits: {
        Closed: () => ({ _tag: 'VideoClosed' }),
        Deleted: ({ computerId, videoId }) => ({
          _tag: 'VideoDeleted',
          computerId,
          videoId,
        }),
        ToolsChecked: ({ computerId }) => ({
          _tag: 'ToolsChecked',
          computerId,
        }),
      },
    }),
    pictures: Actor.child(Picture, {
      each: picturedVideos,
      key: videoKey,
      props: ({ row: { computer, row } }) => ({
        computerId: computer.computerId,
        path: row.picture ?? '',
      }),
    }),
  },
  states: {
    Listing: {
      on: {
        TitleOpened: () => ({ state: { _tag: 'TitleOpen' } }),
        AddOpened: () => ({
          state: {
            _tag: 'Adding',
            link: '',
            settings: null,
            computerId: null,
            problem: null,
          },
        }),
        AddFailed: ({ computerId, link, settings, why }) => ({
          state: {
            _tag: 'Adding',
            link,
            settings,
            computerId,
            problem: `That didn’t work: ${why}.`,
          },
        }),
        DeleteOpened: ({ computerId, videoId }) => ({
          state: { _tag: 'Deleting', computerId, videoId },
        }),
      },
    },
    TitleOpen: {
      on: { TitleClosed: () => ({ state: { _tag: 'Listing' } }) },
      workers: { drawer: { run: showTitleDrawer } },
    },
    Adding: {
      on: {
        LinkChanged: ({ link }, { state }) => ({
          state: { ...state, link, problem: null },
        }),
        SettingsPicked: ({ settings }, { state }) => ({
          state: { ...state, settings },
        }),
        PlacePicked: ({ computerId }, { state }) => ({
          state: { ...state, computerId, problem: null },
        }),
        AddConfirmed: ({ computerId, settings }, { state, data }) => {
          const problem = linkProblem({ data }, state.link, computerId);
          return problem === null
            ? {
                model: { problem: null },
                state: { _tag: 'Listing' },
                command: add({ computerId, link: state.link, settings }),
              }
            : { state: { ...state, problem } };
        },
        AddClosed: () => ({ state: { _tag: 'Listing' } }),
      },
      workers: { dialog: { run: showAddDialog } },
    },
    Deleting: {
      on: {
        DeleteConfirmed: (_, { state: { computerId, videoId } }) => ({
          model: { problem: null },
          state: { _tag: 'Listing' },
          command: DeleteVideo.run(
            { computerId, videoId },
            { failed: changeFailed },
          ),
        }),
        DeleteClosed: () => ({ state: { _tag: 'Listing' } }),
      },
      workers: { question: { run: showDeleteQuestion } },
    },
  },
});

export const LibraryView = View.make(Library, (self) => (
  <Body
    {...self}
    pictures={
      new Map(
        self.children.pictures.map((one) => [
          one.key,
          <PictureView key={one.key} instance={one} />,
        ]),
      )
    }
    video={self.children.video.map((one) => (
      <VideoView key={one.key} instance={one} />
    ))}
  />
));
