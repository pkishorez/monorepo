import { BlocksIcon } from 'lucide-react';
import { uiOf } from '../../logic/shared/index.ts';

export function PluginIcon({
  plugin,
  className,
}: {
  readonly plugin: string;
  readonly className?: string;
}) {
  const Icon = uiOf(plugin)?.icon ?? BlocksIcon;
  return <Icon aria-hidden className={className} />;
}
