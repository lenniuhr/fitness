// Small shared building blocks: header, stepper, bottom sheet, segmented control.

import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { fmtKg } from '../core/format';
import { IconBack } from './icons';
import { pop } from '../state/nav';

export function Header(props: { title?: ComponentChildren; back?: boolean | (() => void); left?: ComponentChildren; right?: ComponentChildren }) {
  const onBack = typeof props.back === 'function' ? props.back : pop;
  return (
    <header class="header">
      <div class="side">
        {props.back ? (
          <button class="icon-btn" onClick={onBack} aria-label="Back">
            <IconBack />
          </button>
        ) : (
          props.left
        )}
      </div>
      <div class="title">{props.title}</div>
      <div class="side right">{props.right}</div>
    </header>
  );
}

/**
 * A big tabular number between − and +. Tapping the number opens the keyboard,
 * which is only meant for odd values: the steppers cover the normal case.
 */
export function Stepper(props: {
  value: number;
  step: number;
  min?: number;
  max?: number;
  unit?: string;
  decimals?: boolean;
  onChange: (v: number) => void;
  format?: (v: number) => string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const clamp = (v: number) => Math.min(props.max ?? Infinity, Math.max(props.min ?? -Infinity, v));
  // Round to the step grid so 2.5 kg steps never drift into 77.49999.
  const round = (v: number) => Math.round(v * 100) / 100;

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  const commit = () => {
    const parsed = parseFloat(draft.replace(',', '.'));
    if (!Number.isNaN(parsed)) props.onChange(clamp(round(props.decimals === false ? Math.round(parsed) : parsed)));
    setEditing(false);
  };

  const shown = props.format ? props.format(props.value) : fmtKg(props.value);
  return (
    <div class="stepper">
      <button class="step" onClick={() => props.onChange(clamp(round(props.value - props.step)))} aria-label="Decrease">
        −
      </button>
      {editing ? (
        <input
          ref={inputRef}
          class="value num"
          inputMode={props.decimals === false ? 'numeric' : 'decimal'}
          value={draft}
          onInput={(e) => setDraft((e.target as HTMLInputElement).value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') setEditing(false);
          }}
        />
      ) : (
        <button
          class="value num"
          onClick={() => {
            setDraft(String(props.value));
            setEditing(true);
          }}
        >
          {shown}
          {props.unit && <span class="unit">{props.unit}</span>}
        </button>
      )}
      <button class="step" onClick={() => props.onChange(clamp(round(props.value + props.step)))} aria-label="Increase">
        +
      </button>
    </div>
  );
}

export function Sheet(props: { title?: string; onClose: () => void; children: ComponentChildren }) {
  return (
    <div class="sheet-backdrop" onClick={props.onClose}>
      <div class="sheet" onClick={(e) => e.stopPropagation()} role="dialog">
        <div class="grab" />
        {props.title && <div class="sheet-title">{props.title}</div>}
        {props.children}
      </div>
    </div>
  );
}

export function Segmented<T extends string>(props: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div class="segmented">
      {props.options.map((o) => (
        <button key={o.value} class={o.value === props.value ? 'on' : ''} onClick={() => props.onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Two-step confirmation inside the page instead of window.confirm(): a blocking
 * browser dialog looks foreign in an installed app.
 */
export function ConfirmButton(props: { label: string; confirmLabel: string; onConfirm: () => void; class?: string }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button class={`btn ${props.class ?? 'danger'} block`} onClick={() => (armed ? props.onConfirm() : setArmed(true))}>
      {armed ? props.confirmLabel : props.label}
    </button>
  );
}
