import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  Computer,
  FilesToSend,
  KnownChats,
  KnownFilesToSend,
  KnownMessagesToSend,
  KnownUploadProgress,
  MessagesToSend,
  SendToChat,
  SentMessages,
  StartChat,
  UploadProgress,
} from '../../../../../replica/index.ts';
import { Cloud } from '../../../../../services/cloud/contract/index.ts';
import { CloudUi } from '../../../../../services/cloud-ui/contract/index.ts';
import { ConnectServer } from '../../../../../services/connect-server/contract/index.ts';
import { Account, Connections } from '../../../../shared/index.ts';
import { FileBytes } from '../../capabilities/file-bytes/contract/index.ts';

export const UploadsShape = Actor.define('Uploads', {
  description:
    'The files on their way to one Computer, and the messages that wait for them: each message is sent by itself once its files are there, in the order of its chat',
  requires: [
    Cloud,
    CloudUi,
    ConnectServer,
    FileBytes,
    ...Replica.requires(
      KnownFilesToSend,
      FilesToSend,
      KnownMessagesToSend,
      MessagesToSend,
      KnownChats,
      KnownUploadProgress,
      UploadProgress,
      StartChat,
      SendToChat,
    ),
  ],
  props: {
    account: Account,
    connections: Connections,
    computer: Computer,
  },
  message: {},
  data: {
    chats: KnownChats.data,
    sent: SentMessages.data,
    files: KnownFilesToSend.data,
    messages: KnownMessagesToSend.data,
  },
});
