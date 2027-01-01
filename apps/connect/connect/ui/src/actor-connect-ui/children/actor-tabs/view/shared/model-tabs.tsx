import type { CSSProperties, ReactNode } from 'react';
import { StarIcon } from 'lucide-react';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import type { AgentSeen } from '../../../../../replica/index.ts';
import { FAVOURITES } from '../../shared/index.ts';
import { AccountMark } from './account-mark.tsx';

export function ModelTabs({
  tab,
  agents,
  favourites,
  modelsOf,
  fill = false,
  className,
  listClassName,
  panelClassName,
  style,
  onTab,
}: {
  readonly tab: string;
  readonly agents: ReadonlyArray<AgentSeen>;
  readonly favourites: ReactNode;
  readonly modelsOf: (agent: AgentSeen) => ReactNode;
  readonly fill?: boolean;
  readonly className?: string;
  readonly listClassName?: string;
  readonly panelClassName?: string;
  readonly style?: CSSProperties;
  readonly onTab: (tab: string) => void;
}) {
  return (
    <Tabs
      fill={fill}
      value={tab}
      onValueChange={(next) => onTab(String(next))}
      className={className ?? ''}
      {...(style === undefined ? {} : { style })}
    >
      <TabsList
        aria-label="Favourites, and each account"
        className={listClassName ?? ''}
      >
        <TabsTab value={FAVOURITES}>
          <StarIcon aria-hidden />
          Favourites
        </TabsTab>
        {agents.map(({ agentId, provider, name }) => (
          <TabsTab key={agentId} value={agentId}>
            <AccountMark provider={provider} name={name} size="small" />
            {name}
          </TabsTab>
        ))}
      </TabsList>
      <TabsPanels>
        <TabsPanel value={FAVOURITES} className={panelClassName ?? ''}>
          {favourites}
        </TabsPanel>
        {agents.map((agent) => (
          <TabsPanel
            key={agent.agentId}
            value={agent.agentId}
            className={panelClassName ?? ''}
          >
            {modelsOf(agent)}
          </TabsPanel>
        ))}
      </TabsPanels>
    </Tabs>
  );
}
