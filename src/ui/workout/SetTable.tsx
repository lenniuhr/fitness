// The parts of an exercise with its sets, used by the running workout and by a
// finished one, so both look and work the same.

import type { ComponentChildren } from 'preact';
import { fmtSet } from '../../core/format';
import { MUSCLE_LABELS, type Bucket, type Exercise, type SetLog } from '../../core/types';
import type { SetInput } from '../../state/workout';
import { Battery } from '../Battery';
import { machineOf } from '../../core/machines';
import { BodyIcon } from '../BodyIcon';
import { NumberField } from '../components';
import { IconDots, IconPlus } from '../icons';

/**
 * Icon, name, machine and the user's own details (else the muscle), and how
 * tired the muscles were. In the running workout the dots open its menu.
 */
export function EntryHead(props: { ex?: Exercise; machineId?: string; bucket?: Bucket; onMenu?: () => void }) {
  const { ex, bucket } = props;
  const details = ex && [machineOf(ex, props.machineId)?.name, ex.note].filter(Boolean).join(' · ');
  return (
    <div class="entry-head">
      {ex ? <BodyIcon primary={ex.primary} secondary={ex.secondary} size={44} /> : <span class="icon-placeholder" />}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div class="name">{ex?.name ?? 'Unknown exercise'}</div>
        {ex && <div class="small muted">{details || MUSCLE_LABELS[ex.primary]}</div>}
      </div>
      {/* Explains why "Previous" can be below the best of a day with a full battery. */}
      {bucket && <Battery bucket={bucket} />}
      {props.onMenu && (
        <button class="menu-btn muted" onClick={props.onMenu} aria-label={`Options for ${ex?.name}`}>
          <IconDots size={22} />
        </button>
      )}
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

/** One set: its number, the numbers to beat, and the fields for today. */
export function SetRow(props: {
  ex?: Exercise;
  set: SetInput;
  no: number;
  previous?: SetLog;
  state?: 'logged' | 'next';
  onChange: (patch: Partial<SetInput>) => void;
  /** The check, in the running workout. */
  children?: ComponentChildren;
}) {
  const { set, no, previous, onChange } = props;
  return (
    <div class={`set-row ${props.state ?? ''}`}>
      <span class="set-no num">{no}</span>
      <span class="prev num">{previous ? fmtSet(previous.weight, previous.reps) : '–'}</span>
      {/* Assisted bodyweight lifts are logged as negative weight; everything else starts at 0. */}
      <NumberField label="Weight" value={set.weight} min={props.ex?.loadType === 'bodyweight' ? -150 : 0} onChange={(weight) => onChange({ weight })} />
      <NumberField label="Reps" integer value={set.reps} onChange={(reps) => onChange({ reps })} />
      {props.children}
    </div>
  );
}
