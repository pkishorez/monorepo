import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Computers, Files } from '@kestack/connect-sdk/ui';
import {
  DeleteVideo,
  LastChoice,
  ToolsOn,
  VideoList,
} from '../replica/index.ts';
import { Video, VideoView } from './children/actor-video/index.ts';
import { Picture, PictureView } from './children/shared/actor-picture/index.ts';
import { add, checkTools, refreshNotes, replaceFile } from './effects.ts';
import { LibraryShape } from './shape.ts';
import {
  changeFailed,
  filesOutdated,
  linkProblem,
  notesWanted,
  openedVideo,
  picturedVideos,
  showsComputers,
  toolsOn,
  videoKey,
} from './shared/index.ts';
import { Body } from './view/index.ts';

export const Library = LibraryShape.build({
  init: () => ({
    model: { problem: null, opened: null },
    state: { _tag: 'Listing' },
  }),
  data: {
    computers: Computers.read(),
    videos: Computers.readEach(VideoList),
    tools: Computers.readEach(ToolsOn),
    files: Files.read(),
    last: LastChoice.read(() => ({})),
  },
  on: {
    ComputerChosen: ({ computerId }) => ({
      command: Computers.choose({ computerId }),
    }),
    VideoOpened: ({ computerId, videoId }) => ({
      model: { problem: null, opened: { computerId, videoId } },
    }),
    VideoClosed: () => ({ model: { opened: null } }),
    VideoDeleted: ({ computerId, videoId }) => ({
      model: { problem: null, opened: null },
      command: DeleteVideo.run(
        { computerId, videoId },
        { failed: changeFailed },
      ),
    }),
    ToolsChecked: ({ computerId }) => ({
      model: { problem: null },
      command: checkTools({ computerId }),
    }),
    ChangeFailed: ({ why }) => ({ model: { problem: why } }),
  },
  workers: {
    notes: { each: notesWanted, run: refreshNotes },
    files: { each: filesOutdated, run: replaceFile },
  },
  children: {
    video: Actor.child(Video, {
      each: openedVideo,
      key: videoKey,
      props: (self) => ({
        computer: self.row.computer,
        namesComputer: showsComputers(self),
        video: self.row.row,
        files: self.data.files.value ?? [],
        tools: toolsOn(self, self.row.computer.computerId),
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
        AddOpened: () => ({
          state: {
            _tag: 'Adding',
            link: '',
            settings: null,
            computerId: null,
            problem: null,
          },
        }),
      },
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
