import { useState } from 'react';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import {
  List,
  ListItem,
  ListSection,
} from '@kestack/web-platform/ui/blocks/list';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Trail,
  TrailBack,
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
import { SwitchRow } from '@kestack/web-platform/ui/components/switch';
import type {
  AgentSeen,
  ChatSettings,
} from '../../../../../../../replica/index.ts';
import {
  AUTOMATIC,
  EFFORTS,
  effortsOf,
  modelName,
  modelsByAge,
  modelsToChoose,
  speedsOf,
} from '../../../../shared/index.ts';
import type { YourApp } from '../../../../shared/index.ts';
import {
  Choice,
  ModelChoice,
  ValueRow,
} from '../../../../view/shared/index.ts';
import { goneModel, withModel } from '../../shared/index.ts';

const STANDARD = 'Standard';

const SEARCHES = { on: true, off: false } as const;

const searchName = (webSearch: boolean | null) => {
  if (webSearch === null) return AUTOMATIC;
  return webSearch ? 'On' : 'Off';
};

type Asked = 'Agent' | 'Model' | 'Thinking' | 'Speed' | 'Web search' | null;

interface Choosing {
  readonly agent: AgentSeen;
  readonly settings: ChatSettings;
  readonly agents: ReadonlyArray<AgentSeen>;
  readonly isOff: boolean;
  readonly onAgent: (agentId: string) => void;
  readonly onSettings: (settings: ChatSettings) => void;
}

export function UsesPage({
  title,
  back,
  line,
  away,
  agent,
  settings,
  agents,
  apps,
  without,
  isOff,
  onAgent,
  onSettings,
  onApp,
}: Omit<Choosing, 'agent' | 'settings'> & {
  readonly title: string;
  readonly back: string;
  readonly line: string;
  readonly away: string | null;
  readonly agent: AgentSeen | null;
  readonly settings: ChatSettings | null;
  readonly apps: ReadonlyArray<YourApp>;
  readonly without: ReadonlyArray<string>;
  readonly onApp: (app: string, isOn: boolean) => void;
}) {
  return (
    <Trail>
      <TrailScreen name={title}>
        <Page
          header={
            <Header>
              <TrailBack label={back} />
              <HeaderTitle subtitle={away}>{title}</HeaderTitle>
            </Header>
          }
        >
          <p className="pt-3 text-body text-pretty text-muted-foreground">
            {line}
          </p>
          {agent !== null && settings !== null && (
            <AgentSection
              agent={agent}
              settings={settings}
              agents={agents}
              isOff={isOff}
              onAgent={onAgent}
              onSettings={onSettings}
            />
          )}
          {apps.length > 0 && (
            <ListSection title="Apps">
              <List card aria-label="Apps">
                {apps.map(({ id, name, description }) => (
                  <ListItem key={id}>
                    <SwitchRow
                      className="px-(--gutter)"
                      title={name}
                      caption={description}
                      checked={!without.includes(id)}
                      disabled={isOff}
                      onCheckedChange={(isOn) => onApp(id, isOn)}
                    />
                  </ListItem>
                ))}
              </List>
            </ListSection>
          )}
        </Page>
      </TrailScreen>
    </Trail>
  );
}

function AgentSection({
  agent,
  settings,
  agents,
  isOff,
  onAgent,
  onSettings,
}: Choosing) {
  const [asked, setAsked] = useState<Asked>(null);
  const { model, effort } = settings;
  const paced = settings._tag === 'Antigravity' ? null : settings;
  const codex = settings._tag === 'Codex' ? settings : null;
  const efforts = effortsOf(agent, model);
  const speeds = speedsOf(agent, model);
  const gone = goneModel(agent, settings);
  const close = () => setAsked(null);
  return (
    <>
      <ListSection>
        <List card aria-label="Agent">
          <ValueRow
            name="Agent"
            value={agent.name}
            isOff={isOff || agents.length < 2}
            onPress={() => setAsked('Agent')}
          />
          <ValueRow
            name="Model"
            value={modelName(agent, model)}
            isOff={isOff || modelsToChoose(agent).length === 0}
            onPress={() => setAsked('Model')}
          />
          {efforts.length > 0 && (
            <ValueRow
              name="Thinking"
              value={effort === null ? AUTOMATIC : EFFORTS[effort]}
              isOff={isOff}
              onPress={() => setAsked('Thinking')}
            />
          )}
          {paced !== null && speeds.length > 0 && (
            <ValueRow
              name="Speed"
              value={
                speeds.find(({ id }) => id === paced.speed)?.name ?? STANDARD
              }
              isOff={isOff}
              onPress={() => setAsked('Speed')}
            />
          )}
          {codex !== null && (
            <ValueRow
              name="Web search"
              value={searchName(codex.webSearch)}
              isOff={isOff}
              onPress={() => setAsked('Web search')}
            />
          )}
        </List>
        {gone !== null && (
          <p
            role="alert"
            className="pt-2 text-caption text-pretty text-destructive"
          >
            {gone} Pick another model.
          </p>
        )}
      </ListSection>
      <Choice
        isOpen={asked === 'Agent'}
        title="Agent"
        line="A chat stays with the agent it begins with."
        chosen={agent.agentId}
        options={agents.map(({ agentId, name }) => ({ value: agentId, name }))}
        onClose={close}
        onChoose={(agentId) => {
          if (agentId !== null) onAgent(agentId);
        }}
      />
      <ModelChoice
        isOpen={asked === 'Model'}
        chosen={model}
        {...modelsByAge(agent)}
        onClose={close}
        onChoose={(picked) => onSettings(withModel(agent, settings, picked))}
      />
      <Choice
        isOpen={asked === 'Thinking'}
        title="Thinking"
        line="More thinking is slower and uses more of your plan."
        chosen={effort}
        options={[
          { value: null, name: AUTOMATIC },
          ...efforts.map((value) => ({ value, name: EFFORTS[value] })),
        ]}
        onClose={close}
        onChoose={(picked) => onSettings({ ...settings, effort: picked })}
      />
      {paced !== null && (
        <Choice
          isOpen={asked === 'Speed'}
          title="Speed"
          line="Faster answers use more of your plan."
          chosen={paced.speed}
          options={[
            { value: null, name: STANDARD },
            ...speeds.map(({ id, name }) => ({ value: id, name })),
          ]}
          onClose={close}
          onChoose={(speed) => onSettings({ ...paced, speed })}
        />
      )}
      {codex !== null && (
        <Choice<keyof typeof SEARCHES>
          isOpen={asked === 'Web search'}
          title="Web search"
          line={`Automatic does what ${agent.name} is set to.`}
          chosen={
            codex.webSearch === null ? null : codex.webSearch ? 'on' : 'off'
          }
          options={[
            { value: null, name: AUTOMATIC },
            { value: 'on', name: 'On' },
            { value: 'off', name: 'Off' },
          ]}
          onClose={close}
          onChoose={(picked) =>
            onSettings({
              ...codex,
              webSearch: picked === null ? null : SEARCHES[picked],
            })
          }
        />
      )}
    </>
  );
}
