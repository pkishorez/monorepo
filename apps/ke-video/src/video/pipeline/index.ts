/*
 * The pipeline: the eight steps that turn a YouTube link into a short video,
 * its transcripts and its summary, one step per call. info, download, audio
 * and transcribe bring the video in and hear it (source.ts); clean-up asks
 * Claude what to cut and plans what stays (clean-up.ts); render,
 * transcripts and summary make what the Video ends with (output.ts). Apart
 * from the steps, clip.ts makes a short clip of one removed part, for
 * `ke-video clip`. The arithmetic lives in edit/, the words in text/, and
 * what runs on this computer in machine/.
 */
export { clip } from './clip.ts';
export { StepFailed } from './job.ts';
export { requirements, run, services } from './run.ts';

export type { Clip } from './clip.ts';
export type { Job } from './job.ts';
export type { PipelineServices, Requirement } from './run.ts';
