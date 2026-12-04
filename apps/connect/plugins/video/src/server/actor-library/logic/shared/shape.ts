import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Broadcaster } from '@kestack/std-toolkit/core';
import { StdTableService } from '@kestack/std-toolkit/db';
import {
  Browser,
  Clip,
  ClipFailed,
  CookiesFailed,
  Detail,
  Line,
  LogLine,
  NotReady,
  NotYouTube,
  SetupState,
  Strength,
  Summary,
  Url,
  Video,
  VideoExists,
  VideoListing,
  VideoNotFound,
} from '../../../../contract/index.ts';
import { videoTable } from '../../../db/index.ts';

export const ClipOutcome = Schema.Union([
  Schema.TaggedStruct('Made', { clip: Clip, bytes: Schema.Finite }),
  Schema.TaggedStruct('Refused', {
    error: Schema.Union([VideoNotFound, NotReady, ClipFailed]),
  }),
]);
export type ClipOutcome = typeof ClipOutcome.Type;

const ClipAsk = Schema.Struct({
  key: Schema.String,
  askers: Schema.Finite,
  outcome: Schema.NullOr(ClipOutcome),
});

export const CookiesChecked = Schema.Struct({
  n: Schema.Finite,
  refused: Schema.NullOr(Schema.String),
});
export type CookiesChecked = typeof CookiesChecked.Type;

const Id = Schema.NonEmptyString;

const Made = Schema.Struct({
  id: Schema.String,
  title: Schema.NullOr(Schema.String),
});

export const LibraryShape = Actor.define('Library', {
  description:
    'Every video on this Computer, made or being made, with its detail and its log, kept in the table; it answers the whole Contract and opens on what a restart left',
  requires: [StdTableService(videoTable.logicalName), Broadcaster],
  model: {
    setup: SetupState,
    asked: Schema.Struct({
      retry: Schema.Finite,
      cookies: Schema.Finite,
      browser: Schema.NullOr(Browser),
    }),
    cookies: CookiesChecked,
    clips: Schema.Array(ClipAsk),
    removing: Schema.Array(Schema.String),
  },
  state: { Opening: {}, Open: {}, Failed: { why: Schema.String } },
  message: {
    Opened: {},
    OpenFailed: { why: Schema.String },
    SetupChanged: { setup: SetupState, cookies: CookiesChecked },
    RetryAsked: {},
    CookiesAsked: { browser: Browser },
    ClipAsked: { key: Schema.String },
    ClipMade: { key: Schema.String, outcome: ClipOutcome },
    ClipTaken: { key: Schema.String },
    Deleted: { id: Schema.String },
    FilesRemoved: { id: Schema.String },
  },
  operations: {
    videos: {
      args: { '>': Schema.NullOr(Video.entity) },
      stream: Schema.Array(Video.entity),
    },
    detail: {
      args: { id: Id, '>': Schema.NullOr(Detail.entity) },
      stream: Schema.Array(Detail.entity),
    },
    log: {
      args: { id: Id, '>': Schema.NullOr(LogLine.entity) },
      stream: Schema.Array(LogLine.entity),
    },
    create: {
      args: { url: Url, strength: Strength },
      result: Video.entity,
      error: Schema.Union([NotYouTube, VideoExists]),
    },
    stop: { args: { id: Id }, result: Video.entity, error: VideoNotFound },
    resume: { args: { id: Id }, result: Video.entity, error: VideoNotFound },
    delete: { args: { id: Id }, result: Schema.Void, error: VideoNotFound },
    makeClip: {
      args: { id: Id, n: Schema.Int },
      result: Clip,
      error: Schema.Union([VideoNotFound, NotReady, ClipFailed]),
    },
    setup: { stream: SetupState },
    retrySetup: { result: Schema.Void },
    setCookies: {
      args: { browser: Browser },
      result: Schema.Void,
      error: CookiesFailed,
    },
    listVideos: {
      result: Schema.Struct({ videos: Schema.Array(VideoListing) }),
    },
    createVideo: {
      args: { url: Url, strength: Strength },
      result: VideoListing,
      error: Schema.Union([NotYouTube, VideoExists]),
    },
    summary: {
      args: { id: Schema.String },
      result: Schema.Struct({ ...Made.fields, summary: Summary }),
      error: Schema.Union([VideoNotFound, NotReady]),
    },
    transcript: {
      args: {
        id: Schema.String,
        which: Schema.Literals(['trimmed', 'full']),
      },
      result: Schema.Struct({ ...Made.fields, lines: Schema.Array(Line) }),
      error: Schema.Union([VideoNotFound, NotReady]),
    },
  },
});
