import {
  ActivityIcon,
  AppWindowIcon,
  BellIcon,
  BellRingIcon,
  DownloadIcon,
  KeyRoundIcon,
  LayoutGridIcon,
  ListChecksIcon,
  MapPinIcon,
  RefreshCwIcon,
  Share2Icon,
  TimerIcon,
  VibrateIcon,
  type LucideIcon,
} from 'lucide-react';
import type { Place } from '../../../pages/index.ts';

export const ICONS: Record<Place, LucideIcon> = {
  Overview: LayoutGridIcon,
  SelfTest: ListChecksIcon,
  Downloads: DownloadIcon,
  LiveStatus: ActivityIcon,
  Sync: RefreshCwIcon,
  Haptics: VibrateIcon,
  Location: MapPinIcon,
  Notifications: BellIcon,
  Share: Share2Icon,
  DeskIsland: AppWindowIcon,
  LiveActivity: TimerIcon,
  LiveUpdate: BellRingIcon,
  Auth: KeyRoundIcon,
};
