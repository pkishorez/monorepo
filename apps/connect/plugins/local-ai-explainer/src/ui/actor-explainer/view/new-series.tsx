import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@kestack/web-platform/ui/components/collapsible';
import {
  Dialog,
  DialogBar,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import {
  Radio,
  RadioGroup,
} from '@kestack/web-platform/ui/components/radio-group';
import { Switch } from '@kestack/web-platform/ui/components/switch';
import type { Self } from './props.ts';

const AUTOMATIC = {
  count: 3,
  style: 'Continuous illustrated story',
  goal: '',
  music: true,
  minutes: 1,
};

export function NewSeries({ model: { draft, problem }, props, send }: Self) {
  const brief = draft?.direction ?? AUTOMATIC;
  const update = (changes: Partial<typeof brief>) => {
    if (draft)
      send({ _tag: 'Edited', ...draft, direction: { ...brief, ...changes } });
  };
  const summary = [
    draft?.agent === 'claude' ? 'Claude Code' : 'Codex',
    draft?.voice === 'gemini' ? 'Gemini voice' : 'Kokoro voice',
    draft?.direction ? brief.count + ' lessons' : 'length by topic',
  ].join(' · ');
  return (
    <Dialog
      phone="top"
      open={draft !== null}
      onOpenChange={(open) => {
        if (!open) send({ _tag: 'Closed' });
      }}
    >
      <DialogContent initialFocus="input">
        {draft && (
          <form
            className="grid gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              send({ _tag: 'Submitted' });
            }}
          >
            <DialogBar>
              <DialogClose
                render={<Button variant="quiet" type="button" flush="start" />}
              >
                Cancel
              </DialogClose>
              <DialogTitle>New series</DialogTitle>
              <Button
                type="submit"
                disabled={!draft.topic.trim() || !props.computer.reachable}
              >
                Create
              </Button>
            </DialogBar>
            <Field>
              <FieldLabel>What would you like to learn?</FieldLabel>
              <Input
                placeholder="How retries work in Effect TS"
                maxLength={500}
                value={draft.topic}
                onChange={(e) =>
                  send({
                    _tag: 'Edited',
                    ...draft,
                    topic: e.currentTarget.value,
                  })
                }
              />
            </Field>
            <Collapsible>
              <CollapsibleTrigger>Options · {summary}</CollapsibleTrigger>
              <CollapsiblePanel>
                <div className="grid gap-5 pt-2">
                  <RadioGroup<'codex' | 'claude'>
                    aria-label="Agent"
                    className="flex gap-6"
                    value={draft.agent}
                    onValueChange={(agent) => {
                      if (agent)
                        send({ _tag: 'Edited', ...draft, agent, model: '' });
                    }}
                  >
                    {(['codex', 'claude'] as const).map((agent) => (
                      <label
                        key={agent}
                        className="flex min-h-11 items-center gap-2"
                      >
                        <Radio value={agent} />
                        {agent === 'claude' ? 'Claude Code' : 'Codex'}
                      </label>
                    ))}
                  </RadioGroup>
                  <Field>
                    <FieldLabel>Model</FieldLabel>
                    <Input
                      placeholder="The agent’s default"
                      maxLength={120}
                      value={draft.model}
                      onChange={(e) =>
                        send({
                          _tag: 'Edited',
                          ...draft,
                          model: e.currentTarget.value,
                        })
                      }
                    />
                  </Field>
                  <RadioGroup<'kokoro' | 'gemini'>
                    aria-label="Narrator"
                    className="grid gap-0"
                    value={draft.voice}
                    onValueChange={(voice) => {
                      if (voice) send({ _tag: 'Edited', ...draft, voice });
                    }}
                  >
                    <label className="flex min-h-11 items-center gap-2">
                      <Radio value="kokoro" />
                      Kokoro, on this Computer
                    </label>
                    <label className="flex min-h-11 items-center gap-2">
                      <Radio value="gemini" />
                      Gemini, paid through OpenRouter
                    </label>
                  </RadioGroup>
                  <Field>
                    <FieldLabel>Lessons, 1 to 12</FieldLabel>
                    <Input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={12}
                      defaultValue={String(brief.count)}
                      onChange={(e) => {
                        const n = e.currentTarget.valueAsNumber;
                        if (Number.isInteger(n) && n >= 1 && n <= 12)
                          update({ count: n });
                      }}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Audience and goal</FieldLabel>
                    <Input
                      maxLength={200}
                      value={brief.goal}
                      placeholder="Beginner, building a first app"
                      onChange={(e) => update({ goal: e.currentTarget.value })}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Visual style</FieldLabel>
                    <Input
                      maxLength={80}
                      value={brief.style}
                      placeholder="Ink on paper"
                      onChange={(e) => update({ style: e.currentTarget.value })}
                    />
                  </Field>
                  <label className="flex min-h-11 items-center justify-between gap-4">
                    Two minutes a lesson
                    <Switch
                      checked={brief.minutes === 2}
                      onCheckedChange={(on) => update({ minutes: on ? 2 : 1 })}
                    />
                  </label>
                  <label className="flex min-h-11 items-center justify-between gap-4">
                    Music under the narration
                    <Switch
                      checked={brief.music}
                      onCheckedChange={(music) => update({ music })}
                    />
                  </label>
                </div>
              </CollapsiblePanel>
            </Collapsible>
            {problem && <p role="alert">{problem}</p>}
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
