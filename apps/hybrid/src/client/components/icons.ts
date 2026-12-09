import {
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
import type { Place } from '../../shared/pages/index.ts';

/** Each page's icon, in the sidebar and at the top of the page. */
export const ICONS: Record<Place, LucideIcon> = {
  Overview: LayoutGridIcon,
  SelfTest: ListChecksIcon,
  Downloads: DownloadIcon,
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
