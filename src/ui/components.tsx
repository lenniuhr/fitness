// Small shared building blocks: header, number inputs, bottom sheet, segmented control.

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { fmtClock, fmtKg, parseRest } from '../core/format';
import { IconBack } from './icons';
import { pop } from '../state/nav';

interface HeaderProps {
  /** The first screen of a tab: its title stands on the left, at the same place in every tab. */
  root?: boolean;
  title?: ComponentChildren;
  back?: boolean | (() => void);
  left?: ComponentChildren;
  right?: ComponentChildren;
}

export function Header(props: HeaderProps) {
  const onBack = typeof props.back === 'function' ? props.back : pop;
  return (
    <header class="header">
      {!props.root && (
        <div class="side">
          {props.back ? (
            <button class="icon-btn" onClick={onBack} aria-label="Back">
              <IconBack />
            </button>
          ) : (
            props.left
          )}
        </div>
      )}
      <div class={`title ${props.root ? 'root' : ''}`}>{props.title}</div>
      <div class="side right">{props.right}</div>
    </header>
  );
}

/**
 * A header with the content below it. Only the content scrolls, so the scroll
 * bar sits beside it and shows up only when something is out of view.
 */
export function Screen(props: HeaderProps & { children: ComponentChildren }) {
  const { children, ...header } = props;
  return (
    <div class="screen">
      <Header {...header} />
      <div class="scroll-area">
        <div class="column">{children}</div>
      </div>
    </div>
  );
}

/**
 * A big tabular number that is edited by typing only; used for weight and reps.
 * Tapping it selects the whole value, so the first key replaces it.
 *
 * WHY every keystroke is passed on: on iOS, tapping a button does not reliably
 * take the focus away from an input, so waiting for "blur" could log the old
 * number when the set is ticked right after typing. While the field is empty or
 * half typed ("-"), the value from before the edit counts.
 *
 * WHY the input is uncontrolled: writing the parsed number back while typing
 * would eat the dot of "77." and the minus of "-".
 */
export function NumberField(props: { value: number; unit?: string; label: string; min?: number; integer?: boolean; onChange: (v: number) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const before = useRef(props.value);
  const justFocused = useRef(false);
  const min = props.min ?? 0;

  const show = () => {
    if (ref.current) ref.current.value = fmtKg(props.value);
  };
  useLayoutEffect(() => {
    if (document.activeElement !== ref.current) show();
  });

  const onInput = () => {
    const parsed = parseFloat((ref.current?.value ?? '').replace(',', '.'));
    if (Number.isNaN(parsed)) return props.onChange(before.current);
    const rounded = props.integer ? Math.round(parsed) : Math.round(parsed * 100) / 100;
    props.onChange(Math.max(min, rounded));
  };

  return (
    <label class="num-field">
      <input
        ref={ref}
        class="num"
        aria-label={props.label}
        // The iOS decimal pad has no minus key. Assisted bodyweight lifts need
        // one, and a number input without inputmode brings up the full number
        // keyboard that has it.
        type={min < 0 ? 'number' : 'text'}
        step="any"
        inputMode={min < 0 ? undefined : props.integer ? 'numeric' : 'decimal'}
        enterkeyhint="done"
        autocomplete="off"
        onFocus={() => {
          before.current = props.value;
          justFocused.current = true;
          ref.current?.select();
        }}
        // The tap that focuses the field also places the caret afterwards, which
        // would undo the selection, so it is selected once more on the click.
        onClick={() => {
          if (justFocused.current) ref.current?.select();
          justFocused.current = false;
        }}
        onInput={onInput}
        onBlur={show}
        onKeyDown={(e) => {
          if (e.key === 'Enter') ref.current?.blur();
        }}
      />
      {props.unit && <span class="unit">{props.unit}</span>}
    </label>
  );
}

/**
 * A big tabular number between − and +, for routine and app settings. Tapping
 * the number opens the keyboard for odd values. Like in NumberField, every
 * keystroke counts, so a button tapped right after typing sees the new number.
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
  /** Reads what was typed; a plain number by default. */
  parse?: (text: string) => number | undefined;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const before = useRef(props.value);
  const inputRef = useRef<HTMLInputElement>(null);
  const editing = draft !== null;
  const clamp = (v: number) => Math.min(props.max ?? Infinity, Math.max(props.min ?? -Infinity, v));
  // Round to the step grid so 2.5 kg steps never drift into 77.49999.
  const round = (v: number) => (props.decimals === false ? Math.round(v) : Math.round(v * 100) / 100);
  const parse = props.parse ?? ((text: string) => parseFloat(text.replace(',', '.')));

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  const onInput = (text: string) => {
    setDraft(text);
    const parsed = parse(text);
    props.onChange(parsed === undefined || Number.isNaN(parsed) ? before.current : clamp(round(parsed)));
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
          onInput={(e) => onInput((e.target as HTMLInputElement).value)}
          onBlur={() => setDraft(null)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') inputRef.current?.blur();
          }}
        />
      ) : (
        <button
          class="value num"
          onClick={() => {
            before.current = props.value;
            setDraft(shown);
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

/** The stepper for a rest time. */
export function RestStepper(props: { value: number; min: number; onChange: (sec: number) => void }) {
  return <Stepper value={props.value} step={15} min={props.min} max={900} format={fmtClock} parse={parseRest} onChange={props.onChange} />;
}

/** A set with strong numbers and quiet units: "77.5 kg 11 reps". With `added`, the weight is on top of the body's own. */
export function SetText(props: { weight: number; reps: number; added?: boolean }) {
  const { weight, reps } = props;
  return (
    <span class="set-text num">
      <span>
        {props.added && (weight ? `BW ${weight < 0 ? '−' : '+'} ` : <b>BW</b>)}
        {(!props.added || weight !== 0) && (
          <>
            <b>{fmtKg(props.added ? Math.abs(weight) : weight)}</b> kg
          </>
        )}
      </span>
      <span>
        <b>{reps}</b> {reps === 1 ? 'rep' : 'reps'}
      </span>
    </span>
  );
}

export function Sheet(props: { title?: string; onClose: () => void; children: ComponentChildren }) {
  return (
    <div class="sheet-backdrop" onClick={props.onClose}>
      <div class="sheet" onClick={(e) => e.stopPropagation()} role="dialog">
        <div class="grab" />
        {props.title && <div class="sheet-title">{props.title}</div>}
        <div class="scroll-area">{props.children}</div>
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
