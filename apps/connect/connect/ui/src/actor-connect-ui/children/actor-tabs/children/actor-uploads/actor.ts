import {
  KnownChats,
  KnownFilesToSend,
  KnownMessagesToSend,
  SentMessages,
} from '../../../../../replica/index.ts';
import { onComputer } from '../../shared/index.ts';
import { giveBack, prepare, send, tidyUp, upload } from './effects/index.ts';
import { UploadsShape } from './shape.ts';
import { toGiveBack, toPrepare, toSend, toUpload } from './shared/index.ts';

export const Uploads = UploadsShape.build({
  init: () => ({}),
  data: {
    chats: KnownChats.read(({ props }) => onComputer(props)),
    sent: SentMessages.read(),
    files: KnownFilesToSend.read(({ props }) => onComputer(props)),
    messages: KnownMessagesToSend.read(({ props }) => onComputer(props)),
  },
  workers: {
    tidyUp: { run: tidyUp },
    prepare: { each: toPrepare, run: prepare },
    upload: { each: toUpload, run: upload },
    send: { each: toSend, run: send },
    giveBack: { each: toGiveBack, run: giveBack },
  },
  on: {},
});
