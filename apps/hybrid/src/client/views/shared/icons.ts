import {
  MicIcon,
  CloudDownloadIcon,
  KeyRoundIcon,
  LayoutGridIcon,
  PaletteIcon,
  HandIcon,
  PointerIcon,
  VibrateIcon,
  type LucideIcon,
} from 'lucide-react';
import type { Place } from '../../../pages/index.ts';

export const ICONS: Record<Place, LucideIcon> = {
  Recorder: MicIcon,
  Overview: LayoutGridIcon,
  Color: PaletteIcon,
  Feedback: PointerIcon,
  Gestures: HandIcon,
  Haptics: VibrateIcon,
  Updates: CloudDownloadIcon,
  Auth: KeyRoundIcon,
};
