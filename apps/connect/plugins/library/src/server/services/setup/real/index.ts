import { spawn } from 'node:child_process';
import { Effect, Layer } from 'effect';
import { type Check, Plugin } from '@kestack/connect-plugin/server';
import { Setup, type Tool } from '../contract/index.ts';

const TOOLS: ReadonlyArray<Tool> = ['yt-dlp', 'ffmpeg'];

const answers = (tool: Tool) =>
  Effect.callback<boolean>((resume) => {
    const child = spawn(tool, [tool === 'ffmpeg' ? '-version' : '--version'], {
      stdio: 'ignore',
    });
    child.on('error', () => resume(Effect.succeed(false)));
    child.on('close', (code) => resume(Effect.succeed(code === 0)));
  }).pipe(
    Effect.timeoutOption('10 seconds'),
    Effect.map((answered) => answered._tag === 'Some' && answered.value),
  );

const WINGET: Readonly<Record<Tool, string>> = {
  'yt-dlp': 'yt-dlp.yt-dlp',
  ffmpeg: 'Gyan.FFmpeg',
};

export const installLine = (
  platform: NodeJS.Platform,
  missing: ReadonlyArray<Tool>,
) => {
  if (platform === 'darwin') return `brew install ${missing.join(' ')}`;
  if (platform === 'win32')
    return `winget install ${missing.map((tool) => WINGET[tool]).join(' ')}`;
  if (platform === 'linux')
    return missing
      .map((tool) =>
        tool === 'yt-dlp' ? 'pipx install yt-dlp' : 'sudo apt install ffmpeg',
      )
      .join(' && ');
  return `install ${missing.join(' and ')}`;
};

export const onPath: Layer.Layer<Setup> = Layer.succeed(Setup, {
  missing: Effect.map(
    Effect.forEach(TOOLS, (tool) =>
      Effect.map(answers(tool), (found) => (found ? [] : [tool])),
    ),
    (found) => found.flat(),
  ),
  install: (missing) => installLine(process.platform, missing),
});

export const checks: ReadonlyArray<Check> = TOOLS.map((tool) =>
  Effect.suspend(() =>
    Plugin.hasProgram(
      tool,
      `${tool} is not installed. Run: ${installLine(process.platform, [tool])}`,
    ),
  ),
);
