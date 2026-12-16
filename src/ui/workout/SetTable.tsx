// The parts of an exercise with its sets, used by the running workout and by a
// finished one, so both look and work the same.

import type { ComponentChildren } from 'preact';
import { fmtSet } from '../../core/format';
import { MUSCLE_LABELS, type Bucket, type Exercise, type SetLog } from '../../core/types';
import type { SetInput } from '../../state/workout';
import { Battery } from '../Battery';
import { BodyIcon } from '../BodyIcon';
import { NumberField } from '../components';
import { IconPlus } from '../icons';

/** Icon, name, the user's own details (else the muscle) and how tired the muscles were. */
export function EntryHead(props: { ex?: Exercise; placeholder: string; bucket?: Bucket }) {
  const { ex, bucket } = props;
  return (
    <div class="entry-head">
      {ex ? <BodyIcon primary={ex.primary} secondary={ex.secondary} size={44} /> : <span class="icon-placeholder" />}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div class="name">{ex?.name ?? props.placeholder}</div>
        {ex && <div class="small muted">{ex.note ?? MUSCLE_LABELS[ex.primary]}</div>}
      </div>
      {/* Explains why "Previous" can be below the best of a day with a full battery. */}
      {bucket && <Battery bucket={bucket} />}
    </div>
  );
}

/** One header per table names the columns, so the rows hold numbers only. */
export function SetTable(props: { withCheck?: boolean; children: ComponentChildren; onAdd: () => void }) {
  return (
    <div class={`set-table ${props.withCheck ? 'with-check' : ''}`}>
      <div class="set-row head">
        <span>Set</span>
        <span>Previous</span>
        <span>kg</span>
        <span>Reps</span>
      </div>
      {props.children}
      <button class="add-set" onClick={props.onAdd}>
        <IconPlus size={16} /> Add set
      </button>
    </div>
  );
}

/**
 * One set. Tapping the number at the left switches between working set and
 * warmup ("W"), so no extra button is needed for that.
 */
export function SetRow(props: {
  ex?: Exercise;
  set: SetInput;
  /** Counts the working sets; null for a warmup. */
  no: number | null;
  previous?: SetLog;
  state?: 'logged' | 'next';
  onChange: (patch: Partial<SetInput>) => void;
  /** The check, in the running workout. */
  children?: ComponentChildren;
}) {
  const { set, no, previous, onChange } = props;
  return (
    <div class={`set-row ${props.state ?? ''}`}>
      <button
        class={`set-no ${no === null ? 'w' : ''}`}
        onClick={() => onChange({ warmup: !set.warmup })}
        aria-pressed={no === null}
        aria-label={no === null ? 'Warmup set' : `Set ${no}, tap for warmup`}
      >
        <span class="num">{no ?? 'W'}</span>
      </button>
      <span class="prev num">{previous ? fmtSet(previous.weight, previous.reps) : '–'}</span>
      {/* Assisted bodyweight lifts are logged as negative weight; everything else starts at 0. */}
      <NumberField label="Weight" value={set.weight} min={props.ex?.loadType === 'bodyweight' ? -150 : 0} onChange={(weight) => onChange({ weight })} />
      <NumberField label="Reps" integer value={set.reps} onChange={(reps) => onChange({ reps })} />
      {props.children}
    </div>
  );
}

/** The number of each row: working sets count 1, 2, 3, warmups have none. */
export function setNumbers(sets: { warmup: boolean }[]): (number | null)[] {
  let n = 0;
  return sets.map((s) => (s.warmup ? null : ++n));
}
