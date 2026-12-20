import {
  CloudDownloadIcon,
  KeyRoundIcon,
  LayoutGridIcon,
  type LucideIcon,
} from 'lucide-react';
import type { Place } from '../../../pages/index.ts';

export const ICONS: Record<Place, LucideIcon> = {
  Overview: LayoutGridIcon,
  Updates: CloudDownloadIcon,
  Auth: KeyRoundIcon,
};
