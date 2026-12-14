import { CallsRpc } from './calls.js';
import { ChatRpc } from './chat.js';
import { ComputersRpc } from './computers.js';
import { FilesRpc } from './files.js';
import { LifecycleRpc } from './lifecycle.js';
import { PhoneRpc } from './phone.js';

export const HostRpc = ComputersRpc.merge(
  CallsRpc,
  FilesRpc,
  PhoneRpc,
  ChatRpc,
  LifecycleRpc,
);

export {
  CallAsked,
  CallFailed,
  CallsRpc,
  Encoded,
  RestartAsked,
} from './calls.js';
export {
  AnswerApproval,
  ChatAt,
  ChatRpc,
  noChat,
  SendChat,
  StartChat,
} from './chat.js';
export {
  Computer,
  ComputersRpc,
  ComputersState,
  Storage,
} from './computers.js';
export {
  FILE_PIECE_MAX,
  FileAsked,
  FileNotFound,
  FilePart,
  FileRange,
  FilesRpc,
} from './files.js';
export {
  InstalledPage,
  Insets,
  LifecycleRpc,
  PageState,
  PageUpdate,
  PageUpdating,
  PageVersion,
  SettingsPlace,
  Theme,
  ThemeName,
  Tidied,
  TidyAsked,
  TidyPlan,
  zeroInsets,
} from './lifecycle.js';
export {
  DownloadPiece,
  FileName,
  FileToSave,
  isOutsideLink,
  MimeType,
  noPhone,
  OutsideLink,
  SAVE_FILE_MAX,
  noPhoneState,
  PhoneDownload,
  PhoneOffers,
  PhoneRpc,
  PhoneState,
  SharedLink,
  Touch,
} from './phone.js';
export { HostRefused } from './refused.js';
