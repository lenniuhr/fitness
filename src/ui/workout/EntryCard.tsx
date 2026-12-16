// One exercise of the running workout, logged in place inside the workout list:
// its head; the pool exercises as chips while the choice is still open; set rows
// with the recent best of that set beside the numbers of last time, so
// confirming a set is one tap. The next set to do is marked, ticked ones step back.
// Swiping left removes a set, or the whole exercise when done on its head.
// WHY in place: the user wants the whole workout on one level, so choosing,
// ticking and adding sets never costs a navigation step mid-set.

import { useState } from 'preact/hooks';
import { preFatigue } from '../../core/fatigue';
import { fmtKg, fmtShortDate } from '../../core/format';
import { epley } from '../../core/levels';
import type { Entry, Exercise, Workout } from '../../core/types';
import { addRow, basisFor, patchRow, previousSets, removeRow, rowsOf, toggleRow } from '../../state/setRows';
import { exercisesById, inspectMode } from '../../state/store';
import { pickExercise, removeEntry } from '../../state/workout';
import { ExercisePicker } from '../ExercisePicker';
import { IconCheck } from '../icons';
import { SwipeRow } from '../SwipeRow';
import { EntryHead, setNumbers, SetRow, SetTable } from './SetTable';

/** DOM id of an entry's card, so the list can scroll a card into view. */
export const entryDomId = (entryId: string) => `entry-${entryId}`;

export function EntryCard(props: { entry: Entry; workout: Workout; nextKey?: string }) {
  const { entry, workout } = props;
  const ex = entry.exerciseId ? exercisesById.value.get(entry.exerciseId) : undefined;
  const [pickingOther, setPickingOther] = useState(false);
  const poolExercises = entry.pool.map((id) => exercisesById.value.get(id)).filter((e): e is Exercise => !!e);
  // Once a set is logged the exercise is fixed, so the chips would only be
  // disabled noise; they show while the choice is still open.
  const showChips = entry.sets.length === 0 && (poolExercises.length > 1 || !ex);

  return (
    <section class="entry-card" id={entryDomId(entry.id)}>
      <SwipeRow label={`Remove ${ex?.name ?? 'exercise'}`} onRemove={() => removeEntry(entry.id)}>
        <EntryHead ex={ex} placeholder="Pick an exercise" bucket={ex && preFatigue(workout, entry, ex, exercisesById.value).bucket} />
      </SwipeRow>
      {showChips && (
        <div class="pad" style={{ paddingBottom: 8 }}>
          {/* One scrolling line once an exercise is chosen; wrapped while nothing is, so every option is visible. */}
          <div class={`chips ${ex ? 'scroll' : ''}`}>
            {poolExercises.map((p) => (
              <button key={p.id} class={`chip ${p.id === ex?.id ? 'on' : ''}`} onClick={() => pickExercise(entry.id, p.id)}>
                {p.name}
              </button>
            ))}
            <button class="chip" onClick={() => setPickingOther(true)}>
              Other…
            </button>
          </div>
        </div>
      )}
      {ex && <Sets entry={entry} workout={workout} ex={ex} nextKey={props.nextKey} />}
      {pickingOther && (
        <ExercisePicker
          title="Do instead"
          onClose={() => setPickingOther(false)}
          onPick={(p) => {
            pickExercise(entry.id, p.id);
            setPickingOther(false);
          }}
        />
      )}
    </section>
  );
}

function Sets(props: { entry: Entry; workout: Workout; ex: Exercise; nextKey?: string }) {
  const { entry, workout, ex } = props;
  const rows = rowsOf(workout, entry);
  const numbers = setNumbers(rows);
  const previous = previousSets(workout, entry, ex);

  const toggle = (key: string) => {
    // Close the keyboard if a number was still being typed.
    (document.activeElement as HTMLElement | null)?.blur();
    toggleRow(entry.id, key);
  };

  return (
    <>
      {inspectMode.value && <InspectEntry entry={entry} workout={workout} ex={ex} />}
      <SetTable withCheck onAdd={() => addRow(entry.id)}>
        {rows.map((r, i) => {
          const no = numbers[i];
          return (
            <div key={r.key}>
              <SwipeRow label="Remove set" onRemove={() => removeRow(entry.id, r.key)}>
                <SetRow
                  ex={ex}
                  set={r}
                  no={no}
                  previous={no ? previous[no - 1] : undefined}
                  state={r.setId ? 'logged' : r.key === props.nextKey ? 'next' : undefined}
                  onChange={(patch) => patchRow(entry.id, r.key, patch)}
                >
                  {/* Only a done set shows a tick; an open one is an empty circle. */}
                  <button class={`check ${r.setId ? 'on' : ''}`} onClick={() => toggle(r.key)} aria-label="Set done" aria-pressed={!!r.setId}>
                    {r.setId && <IconCheck size={22} />}
                  </button>
                </SetRow>
              </SwipeRow>
              {inspectMode.value && !r.warmup && (
                <div class="inspect" style={{ padding: '0 16px 6px 62px' }}>
                  e1RM {fmtKg(epley(r.weight, r.reps))} {r.reps > 12 ? '(over 12 reps: ignored by levels)' : ''}
                </div>
              )}
            </div>
          );
        })}
      </SetTable>
    </>
  );
}

function InspectEntry(props: { entry: Entry; workout: Workout; ex: Exercise }) {
  const { score, bucket } = preFatigue(props.workout, props.entry, props.ex, exercisesById.value);
  const basis = basisFor(props.workout, props.entry, props.ex);
  return (
    <div class="inspect pad">
      fatigue score {score.toFixed(2)} · bucket {bucket} · prefill from {basis ? `${basis.bucket} ${fmtShortDate(basis.at)}` : 'none'}
    </div>
  );
}
