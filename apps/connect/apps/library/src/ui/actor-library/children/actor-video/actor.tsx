import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import type { InstanceOf } from '@kestack/kabuki/types';
import { changeFailed } from '@kestack/connect-sdk/ui';
import {
  ChangeSettings,
  RetryVideo,
  VideoNotes,
} from '../../../replica/index.ts';
import { videoTitle } from '../../shared/index.ts';
import { Picture, PictureView } from '../shared/actor-picture/index.ts';
import {
  forgetFiles,
  keepFile,
  openSource,
  rememberTime,
  showPage,
  showQuestion,
  showVideo,
  tellReached,
} from './effects.ts';
import { VideoShape } from './shape.ts';
import {
  filesToForget,
  fileShown,
  FIRST_TRIES,
  inOriginal,
  inVersion,
  sourceWanted,
  waysToPlay,
} from './shared/index.ts';
import { Body } from './view/index.ts';

const REMEMBER_EVERY = 3;

const AT_THE_END = 3;

const remembered = (
  { computer, video }: InstanceOf<typeof VideoShape>['props'],
  time: number,
) =>
  rememberTime({
    computerId: computer.computerId,
    videoId: video.videoId,
    time: time > (video.original?.seconds ?? Infinity) - AT_THE_END ? 0 : time,
  });

export const Video = VideoShape.build({
  init: () => ({
    model: {
      problem: null,
      page: null,
      isPageOpen: false,
      picked: null,
      source: null,
      opening: { count: 0, triesLeft: FIRST_TRIES },
      time: null,
      playing: false,
      asked: { count: 0, time: null, play: false },
    },
    state: { _tag: 'Open' },
  }),
  data: {
    notes: VideoNotes.read(({ props: { computer, video } }) => ({
      computerId: computer.computerId,
      videoId: video.videoId,
    })),
  },
  workers: {
    video: { while: ({ props }) => props.isOpen, run: showVideo },
    page: {
      while: ({ model, props }) => props.isOpen && model.isPageOpen,
      run: showPage,
    },
    question: {
      while: ({ state }) => state._tag !== 'Open',
      run: showQuestion,
    },
    source: { each: sourceWanted, run: openSource },
    reached: { each: waysToPlay, run: tellReached },
  },
  on: {
    BackAsked: () => ({ emit: { _tag: 'Closed' } }),
    PageOpened: ({ page }) => ({ model: { page, isPageOpen: true } }),
    PageClosed: () => ({ model: { isPageOpen: false } }),
    VersionPicked: ({ version }) => ({ model: { picked: version } }),
    MomentPicked: ({ time }, self) => ({
      model: {
        time,
        playing: true,
        asked: {
          count: self.model.asked.count + 1,
          time: inVersion(self, self.model.source?.version ?? 'Original', time),
          play: true,
        },
      },
    }),
    CutPicked: ({ time }, { model }) => ({
      model: {
        picked: 'Original',
        time,
        playing: true,
        asked:
          model.source?.version === 'Original'
            ? { count: model.asked.count + 1, time, play: true }
            : model.asked,
      },
    }),
    PlayToggled: (_, { model }) => ({
      model: {
        asked: {
          count: model.asked.count + 1,
          time: null,
          play: !model.playing,
        },
      },
    }),
    PlayAgainAsked: (_, { model }) => ({
      model: {
        opening: { count: model.opening.count + 1, triesLeft: FIRST_TRIES },
      },
    }),
    SourceOpened: ({ version, url, time }, self) => ({
      model: {
        source: { version, url },
        picked: version,
        time,
        asked: {
          count: self.model.asked.count + 1,
          time: inVersion(self, version, time),
          play: self.model.playing,
        },
      },
    }),
    FileReached: (_, { model: { opening } }) => ({
      model: { opening: { ...opening, triesLeft: FIRST_TRIES } },
    }),
    SourceLost: (_, { model: { opening } }) => ({
      model: {
        source: null,
        opening: {
          count: opening.count + 1,
          triesLeft: Math.max(0, opening.triesLeft - 1),
        },
      },
    }),
    Played: ({ time }, self) => {
      const { model, props } = self;
      if (model.source === null) return {};
      const now = inOriginal(self, model.source.version, time);
      const opening = { ...model.opening, triesLeft: FIRST_TRIES };
      const turn = Math.floor(now / REMEMBER_EVERY);
      if (turn === Math.floor((model.time ?? 0) / REMEMBER_EVERY))
        return { model: { time: now, opening } };
      return {
        model: { time: now, opening },
        command: remembered(props, now),
      };
    },
    PlayingChanged: ({ playing }, { model, props }) => ({
      model: { playing },
      ...(playing || model.time === null
        ? {}
        : { command: remembered(props, model.time) }),
    }),
    KeepAsked: (_, self) => {
      const file = fileShown(self);
      const { computer, video } = self.props;
      return file === null
        ? {}
        : {
            model: { problem: null },
            command: keepFile({
              computerId: computer.computerId,
              path: file.path,
              title: videoTitle(video),
            }),
          };
    },
    ForgetAsked: (_, self) => {
      const { computer } = self.props;
      return {
        model: {
          problem: null,
          ...(computer.reachable ? {} : { source: null, playing: false }),
        },
        command: forgetFiles({
          computerId: computer.computerId,
          paths: filesToForget(self),
        }),
      };
    },
    RetryAsked: (_, { props: { computer, video } }) => ({
      model: { problem: null },
      command: RetryVideo.run(
        { computerId: computer.computerId, videoId: video.videoId },
        { failed: changeFailed },
      ),
    }),
    CheckAsked: (_, { props: { computer } }) => ({
      emit: { _tag: 'ToolsChecked', computerId: computer.computerId },
    }),
    ChangeFailed: ({ why }) => ({ model: { problem: why } }),
    NoticeGone: () => ({ model: { problem: null } }),
  },
  children: {
    picture: Actor.child(Picture, {
      while: ({ props }) => props.video.picture !== null,
      props: ({ props: { computer, video } }) => ({
        computerId: computer.computerId,
        path: video.picture ?? '',
      }),
    }),
  },
  states: {
    Open: {
      on: {
        ChangeOpened: (_, { props }) => ({
          state: { _tag: 'Changing', settings: props.video.settings },
        }),
        DeleteOpened: () => ({ state: { _tag: 'Deleting' } }),
      },
    },
    Changing: {
      on: {
        SettingsPicked: ({ settings }) => ({
          state: { _tag: 'Changing', settings },
        }),
        ChangeConfirmed: (_, { state, props: { computer, video } }) => ({
          model: { problem: null },
          state: { _tag: 'Open' },
          command: ChangeSettings.run(
            {
              computerId: computer.computerId,
              videoId: video.videoId,
              settings: state.settings,
            },
            { failed: changeFailed },
          ),
        }),
        QuestionClosed: () => ({ state: { _tag: 'Open' } }),
      },
    },
    Deleting: {
      on: {
        DeleteConfirmed: (_, { props: { computer, video } }) => ({
          state: { _tag: 'Open' },
          emit: {
            _tag: 'Deleted',
            computerId: computer.computerId,
            videoId: video.videoId,
          },
        }),
        QuestionClosed: () => ({ state: { _tag: 'Open' } }),
      },
    },
  },
});

export const VideoView = View.make(Video, (self) => (
  <Body
    {...self}
    picture={
      self.children.picture === undefined ? null : (
        <PictureView instance={self.children.picture} />
      )
    }
  />
));
