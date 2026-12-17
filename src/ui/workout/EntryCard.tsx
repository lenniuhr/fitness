// One exercise of the running workout, logged in place inside the workout list:
// its head; set rows
// with the recent best of that set beside the numbers of last time, so
// confirming a set is one tap. A ticked set fills its row with colour, the next
// one to do only has a quiet mark.
// Swiping left removes a set, or the whole exercise when done on its head.
// A slot without an exercise is one block with a large row per pool exercise.
// The dots in the head open a menu for the rare choices: the machine, another
// exercise for today, or removing it.
// WHY in place: the user wants the whole workout on one level, so choosing,
// ticking and adding sets never costs a navigation step mid-set.

import { useState } from 'preact/hooks';
import { preFatigue } from '../../core/fatigue';
import { fmtAgo, fmtKg, fmtShortDate } from '../../core/format';
import { epley } from '../../core/levels';
import { canSplit, machineOf } from '../../core/machines';
import { sessionsOf } from '../../core/suggest';
import type { Entry, Exercise, Workout } from '../../core/types';
import { addRow, basisFor, patchRow, previousSets, removeRow, rowsOf, toggleRow } from '../../state/setRows';
import { exercisesById, inspectMode, workouts } from '../../state/store';
import { pickExercise, pickMachine, removeEntry } from '../../state/workout';
import { BodyIcon } from '../BodyIcon';
import { Sheet } from '../components';
import { ExercisePicker } from '../ExercisePicker';
import { IconCheck, IconChevron, IconMachine, IconPlus, IconSwap, IconTrash } from '../icons';
import { MachineSheet } from '../MachineSheet';
import { SwipeRow } from '../SwipeRow';
import { EntryHead, SetRow, SetTable } from './SetTable';

/** DOM id of an entry's card, so the list can scroll a card into view. */
export const entryDomId = (entryId: string) => `entry-${entryId}`;

export function EntryCard(props: { entry: Entry; workout: Workout; nextKey?: string }) {
  const { entry, workout } = props;
  const ex = entry.exerciseId ? exercisesById.value.get(entry.exerciseId) : undefined;
  const [open, setOpen] = useState<'menu' | 'machine' | 'replace' | 'other' | null>(null);
  const close = () => setOpen(null);
  const poolExercises = entry.pool.map((id) => exercisesById.value.get(id)).filter((e): e is Exercise => !!e);

  return (
    <section class="entry-card" id={entryDomId(entry.id)}>
      <SwipeRow label={`Remove ${ex?.name ?? 'exercise'}`} onRemove={() => removeEntry(entry.id)}>
        {ex ? (
          <EntryHead ex={ex} machineId={entry.machineId} bucket={preFatigue(workout, entry, ex, exercisesById.value).bucket} onMenu={() => setOpen('menu')} />
        ) : (
          <div class="open-slot">
            <div class="title">Pick an exercise</div>
            <Options pool={poolExercises} workout={workout} onPick={(id) => pickExercise(entry.id, id)} onOther={() => setOpen('other')} />
          </div>
        )}
      </SwipeRow>
      {ex && <Sets entry={entry} workout={workout} ex={ex} nextKey={props.nextKey} />}
      {ex && open === 'menu' && (
        <Sheet title={ex.name} onClose={close}>
          {canSplit(ex) && (
            <button class="list-row" onClick={() => setOpen('machine')}>
              <IconMachine />
              <span class="grow">{ex.machines?.length ? 'Change machine' : 'Add a machine'}</span>
              <span class="muted">{machineOf(ex, entry.machineId)?.name}</span>
              <IconChevron class="chev" />
            </button>
          )}
          <button class={`list-row ${entry.sets.length ? 'muted' : ''}`} disabled={entry.sets.length > 0} onClick={() => setOpen('replace')}>
            <IconSwap />
            <span class="grow">
              <div>Replace for today</div>
              {entry.sets.length > 0 && <div class="small">Only while no set is ticked</div>}
            </span>
            {entry.sets.length === 0 && <IconChevron class="chev" />}
          </button>
          <button class="list-row danger" onClick={() => removeEntry(entry.id)}>
            <IconTrash />
            <span class="grow">Remove exercise</span>
          </button>
        </Sheet>
      )}
      {ex && open === 'machine' && (
        <MachineSheet
          ex={ex}
          machineId={entry.machineId}
          workoutId={workout.id}
          onClose={close}
          onPick={(id) => {
            pickMachine(entry.id, id);
            close();
          }}
        />
      )}
      {ex && open === 'replace' && (
        <Sheet title="Replace for today" onClose={close}>
          <div class="open-slot">
            <Options
              pool={poolExercises.filter((p) => p.id !== ex.id)}
              workout={workout}
              onPick={(id) => {
                pickExercise(entry.id, id);
                close();
              }}
              onOther={() => setOpen('other')}
            />
          </div>
        </Sheet>
      )}
      {open === 'other' && (
        <ExercisePicker
          title={ex ? 'Do instead' : 'Pick an exercise'}
          onClose={close}
          onPick={(p, machineId) => {
            pickExercise(entry.id, p.id, machineId);
            close();
          }}
        />
      )}
    </section>
  );
}

/** The exercises the routine offers for this place, then all others. */
function Options(props: { pool: Exercise[]; workout: Workout; onPick: (id: string) => void; onOther: () => void }) {
  const { workout } = props;
  const now = new Date(workout.startedAt);
  return (
    <div class="options">
      {props.pool.map((p) => {
        // Helps to alternate between the exercises of a slot.
        const last = sessionsOf(workouts.value, p.id, workout.startedAt, workout.id)[0];
        return (
          <button key={p.id} onClick={() => props.onPick(p.id)}>
            <BodyIcon primary={p.primary} secondary={p.secondary} size={44} />
            <span>
              <span class="name">{p.name}</span>
              <span class="small muted">{last ? `Last done ${fmtAgo(last.at, now)}` : 'Not done yet'}</span>
            </span>
          </button>
        );
      })}
      <button class="other" onClick={props.onOther}>
        <IconPlus size={20} />
        {props.pool.length ? 'Other exercise' : 'Choose from all exercises'}
      </button>
    </div>
  );
}

function Sets(props: { entry: Entry; workout: Workout; ex: Exercise; nextKey?: string }) {
  const { entry, workout, ex } = props;
  const rows = rowsOf(workout, entry);
  const previous = previousSets(workout, entry, ex);
  // The row ticked last, so only its check plays the animation.
  const [popped, setPopped] = useState<string>();

  const toggle = (key: string) => {
    // Close the keyboard if a number was still being typed.
    (document.activeElement as HTMLElement | null)?.blur();
    setPopped(key);
    toggleRow(entry.id, key);
  };

  return (
    <>
      {inspectMode.value && <InspectEntry entry={entry} workout={workout} ex={ex} />}
      <SetTable withCheck onAdd={() => addRow(entry.id)}>
        {rows.map((r, i) => (
          <div key={r.key}>
            <SwipeRow label="Remove set" onRemove={() => removeRow(entry.id, r.key)}>
              <SetRow
                ex={ex}
                set={r}
                no={i + 1}
                previous={previous[i]}
                state={r.setId ? 'logged' : r.key === props.nextKey ? 'next' : undefined}
                onChange={(patch) => patchRow(entry.id, r.key, patch)}
              >
                {/* A done set is a filled circle with a tick; an open one is an empty circle. */}
                <button class={`check ${r.setId ? 'on' : ''} ${r.setId && r.key === popped ? 'pop' : ''}`} onClick={() => toggle(r.key)} aria-label="Set done" aria-pressed={!!r.setId}>
                  {r.setId && <IconCheck size={22} />}
                </button>
              </SetRow>
            </SwipeRow>
            {inspectMode.value && (
              <div class="inspect" style={{ padding: '0 16px 6px 62px' }}>
                e1RM {fmtKg(epley(r.weight, r.reps))} {r.reps > 12 ? '(over 12 reps: ignored by levels)' : ''}
              </div>
            )}
          </div>
        ))}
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
