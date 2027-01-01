import { CircleHelpIcon, ListOrderedIcon, MapIcon } from 'lucide-react';

export const PARTS = [
  {
    id: 'big-picture',
    name: 'Big picture',
    says: 'The whole idea, told in pictures',
    Icon: MapIcon,
  },
  {
    id: 'workflow',
    name: 'The workflow',
    says: 'How you work with it, step by step',
    Icon: ListOrderedIcon,
  },
  {
    id: 'explainers',
    name: 'Explainers',
    says: 'One question at a time',
    Icon: CircleHelpIcon,
  },
] as const;
