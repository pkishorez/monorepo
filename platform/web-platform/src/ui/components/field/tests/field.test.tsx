import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Checkbox } from '../../checkbox/index.ts';
import { Input } from '../../input/index.ts';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  Label,
} from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const draw = (node: ReactNode) => {
  act(() => root.render(node));
  return host;
};

const slot = (name: string) =>
  host.querySelector(`[data-slot="${name}"]`) as HTMLElement;

const classes = (element: Element) => element.className.split(' ');

describe('Field', () => {
  it('names and describes its control', () => {
    draw(
      <Field>
        <FieldLabel>Email</FieldLabel>
        <Input />
        <FieldDescription>We never share it.</FieldDescription>
      </Field>,
    );
    const input = host.querySelector('input') as HTMLInputElement;
    const label = slot('field-label') as HTMLLabelElement;
    expect(label.htmlFor).toBe(input.id);
    expect(input.getAttribute('aria-describedby')).toContain(
      slot('field-description').id,
    );
  });

  it('shows an error while the field is invalid, and none before', () => {
    draw(
      <Field>
        <FieldLabel>Email</FieldLabel>
        <Input />
        <FieldError>That email is taken.</FieldError>
      </Field>,
    );
    expect(slot('field-error')).toBeNull();
    draw(
      <Field invalid>
        <FieldLabel>Email</FieldLabel>
        <Input />
        <FieldError>That email is taken.</FieldError>
      </Field>,
    );
    expect(slot('field-error').textContent).toBe('That email is taken.');
    expect(classes(slot('field-error'))).toContain('text-destructive');
    expect(host.querySelector('input')?.getAttribute('aria-invalid')).toBe(
      'true',
    );
  });

  it('disables its control and marks every part', () => {
    draw(
      <Field disabled>
        <FieldLabel>Email</FieldLabel>
        <Input />
      </Field>,
    );
    expect(host.querySelector('input')?.disabled).toBe(true);
    expect(slot('field-label').hasAttribute('data-disabled')).toBe(true);
  });
});

describe('FieldSet', () => {
  it('is a native fieldset named by its legend, its fields stacked', () => {
    draw(
      <FieldSet>
        <FieldLegend>Address</FieldLegend>
        <FieldGroup>
          <Field>
            <FieldLabel>City</FieldLabel>
            <Input />
          </Field>
        </FieldGroup>
      </FieldSet>,
    );
    expect(slot('field-set').tagName).toBe('FIELDSET');
    expect(slot('field-legend').tagName).toBe('LEGEND');
    expect(classes(slot('field-group'))).toContain('gap-4');
  });

  it('disables every field inside it', () => {
    draw(
      <FieldSet disabled>
        <FieldLegend>Address</FieldLegend>
        <Field>
          <FieldLabel>City</FieldLabel>
          <Input />
        </Field>
      </FieldSet>,
    );
    expect(host.querySelector('input')?.matches(':disabled')).toBe(true);
  });
});

describe('Label', () => {
  it('is a native label in the label role', () => {
    draw(<Label htmlFor="terms">Accept the terms</Label>);
    const label = slot('label') as HTMLLabelElement;
    expect(label.tagName).toBe('LABEL');
    expect(label.htmlFor).toBe('terms');
    expect(classes(label)).toContain('text-label');
  });

  it('answers a press as one with the checkbox in it, and not around a text field', () => {
    const pressed = (control: ReactNode) => {
      act(() => root.render(<Label>Milk {control}</Label>));
      const label = host.querySelector('label')!;
      act(
        () =>
          void label.dispatchEvent(
            new MouseEvent('pointerdown', { bubbles: true, button: 0 }),
          ),
      );
      const answered = label.hasAttribute('data-pressed');
      act(() => root.render(null));
      return answered;
    };
    expect(pressed(<Checkbox />)).toBe(true);
    expect(pressed(<Checkbox disabled />)).toBe(false);
    expect(pressed(<Input />)).toBe(false);
  });
});
