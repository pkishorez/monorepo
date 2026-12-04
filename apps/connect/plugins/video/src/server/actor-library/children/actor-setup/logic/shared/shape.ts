import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { ConnectServerHost } from '@kestack/connect-plugin';
import {
  Browser,
  SetupState,
  SetupStatus,
  SetupStep,
  SetupStepName,
} from '../../../../../../contract/index.ts';
import { Claude } from '../../../../../services/claude/contract/index.ts';
import { Media } from '../../../../../services/media/contract/index.ts';
import { Speech } from '../../../../../services/speech/contract/index.ts';
import { YouTube } from '../../../../../services/youtube/contract/index.ts';
import { Library } from '../../../../capabilities/library/contract/index.ts';
import { CookiesChecked } from '../../../../logic/shared/index.ts';

export const SetupShape = Actor.define('Setup', {
  description:
    "Whether this Computer is ready to make videos: it asks YouTube, Media, Claude and Speech, fetches the speech runtime and model, lets yt-dlp use a browser's cookies, and holds new videos until it is Ready",
  requires: [YouTube, Media, Claude, Speech, Library, ConnectServerHost],
  props: {
    retry: Schema.Finite,
    cookies: Schema.Finite,
    browser: Schema.NullOr(Browser),
  },
  model: {
    steps: Schema.Array(SetupStep),
    retried: Schema.Finite,
    cookies: CookiesChecked,
  },
  state: { Checking: {}, Blocked: {}, Ready: {} },
  message: {
    StepChecked: { name: SetupStepName, status: SetupStatus },
    Checked: {},
    Retried: { n: Schema.Finite },
    CookiesChecked: { status: SetupStatus, cookies: CookiesChecked },
  },
  emits: { Changed: { setup: SetupState, cookies: CookiesChecked } },
});
