import type { InstanceOf } from '@kestack/kabuki/types';
import type { Video, Waiting } from '@kestack/connect-plugin-video/api';
import {
  currentStepOf,
  type Mark,
  overallOf,
  STEP_LABELS,
} from '../../../../../logic/shared/index.ts';
import type { VideoScreenShape } from '../index.ts';
import { videoOf } from './screen.ts';

type Data = InstanceOf<typeof VideoScreenShape>;

const waitingLineOf = (waiting: Waiting | null) => {
  switch (waiting) {
    case 'setup':
      return 'Waiting for setup';
    case 'lane':
      return 'Waiting for another video';
    case null:
      return 'Waiting to start';
  }
};

const isWaiting = (video: Video) =>
  video.state === 'queued' || currentStepOf(video).state === 'waiting';

export type Progressing = {
  readonly label: string;
  readonly overall: number;
  readonly latest: string;
  readonly stopped: boolean;
};

export const progressOf = (data: Data): Progressing | null => {
  const video = videoOf(data);
  if (video === null) return null;
  const overall = overallOf(video);
  const step = STEP_LABELS[currentStepOf(video).step];
  if (video.state === 'stopped')
    return {
      label: `Stopped while ${step.toLowerCase()}`,
      overall,
      latest: 'Finished steps are kept.',
      stopped: true,
    };
  return {
    label: isWaiting(video) ? waitingLineOf(video.waiting) : step,
    overall,
    latest: video.latest ?? '',
    stopped: false,
  };
};

export const stepsOf = (data: Data) =>
  (videoOf(data)?.steps ?? []).map(({ step, state }) => ({
    step,
    title: STEP_LABELS[step],
    mark: state satisfies Mark,
  }));

export const failureOf = (data: Data) => {
  const error = videoOf(data)?.error ?? null;
  return error === null
    ? null
    : {
        title: `Failed while ${STEP_LABELS[error.step].toLowerCase()}`,
        message: error.message,
        retry: `Resume starts again from ${STEP_LABELS[error.step].toLowerCase()}.`,
      };
};

export const reasonOf = ({ props }: Data) => {
  switch (props.block) {
    case null:
      return null;
    case 'Offline':
      return 'You’re offline. You can change this video once you’re back.';
    case 'Away':
      return `You can change this video once ${props.computerName} is back.`;
    case 'NotRunning':
      return `You can change this video once Video runs on ${props.computerName} again.`;
  }
};

export const youtubeOf = (data: Data) => videoOf(data)?.url ?? null;

export const goneLineOf = ({ props }: Data) =>
  `This video isn’t on ${props.computerName} any more.`;
