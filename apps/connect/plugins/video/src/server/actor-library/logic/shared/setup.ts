import type {
  SetupState,
  SetupStatus,
  SetupStep,
  SetupStepName,
} from '../../../../contract/index.ts';

const TITLES: Record<SetupStepName, string> = {
  ffmpeg: 'ffmpeg',
  ffprobe: 'ffprobe',
  'yt-dlp': 'yt-dlp',
  claude: 'Claude Code',
  cookies: "yt-dlp uses your browser's cookies",
  'speech-runtime': 'Speech runtime',
  'speech-model': 'Speech model',
  ready: 'Ready',
};

const ORDER: ReadonlyArray<SetupStepName> = [
  'ffmpeg',
  'ffprobe',
  'yt-dlp',
  'claude',
  'cookies',
  'speech-runtime',
  'speech-model',
  'ready',
];

export const PENDING: SetupStatus = { _tag: 'Pending' };

export const pendingSteps: ReadonlyArray<SetupStep> = ORDER.map((name) => ({
  name,
  title: TITLES[name],
  status: PENDING,
}));

export const initialSetup: SetupState = {
  ready: false,
  running: false,
  steps: pendingSteps,
};
