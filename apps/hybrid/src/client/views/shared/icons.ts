import {
  CloudDownloadIcon,
  KeyRoundIcon,
  LayoutGridIcon,
  VibrateIcon,
  type LucideIcon,
} from 'lucide-react';
import type { Place } from '../../../pages/index.ts';

export const ICONS: Record<Place, LucideIcon> = {
  Overview: LayoutGridIcon,
  Haptics: VibrateIcon,
  Updates: CloudDownloadIcon,
  Auth: KeyRoundIcon,
};
