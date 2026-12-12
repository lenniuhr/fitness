// The running workout as a full-screen layer: slots as a vertical list, drag
// to reorder, "+" for exercises outside the plan, rest timer at the bottom,
// "Finish" at the top. Shrinking it leaves a bar above the tabs, like a music
// player.

import { useState } from 'preact/hooks';
import { fmtClock, fmtSet } from '../../core/format';
import type { Entry } from '../../core/types';
import { loggingEntryId, openWorkout, summaryWorkoutId, workoutOpen } from '../../state/nav';
import { remainingSec, rest } from '../../state/rest';
import { activeWorkout, exercisesById, nowSec } from '../../state/store';
import { addEntry, discardWorkout, finishWorkout, moveEntry } from '../../state/workout';
import { BodyIcon } from '../BodyIcon';
import { ConfirmButton, Header } from '../components';
import { DragList } from '../DragList';
import { ExercisePicker } from '../ExercisePicker';
import { IconChevron, IconDown, IconGrip, IconPlus } from '../icons';
import { LogExercise } from './LogExercise';
import { RestBar } from './RestBar';
import { Summary } from './Summary';

export function WorkoutLayer() {
  if (!workoutOpen.value) return null;
  if (summaryWorkoutId.value) {
    return (
      <div class="overlay">
        <div class="overlay-inner">
          <Summary workoutId={summaryWorkoutId.value} />
        </div>
      </div>
    );
  }
  const w = activeWorkout.value;
  if (!w) return null;
  const entry = loggingEntryId.value ? w.entries.find((e) => e.id === loggingEntryId.value) : undefined;
  return (
    <div class="overlay">
      <div class="overlay-inner">{entry ? <LogExercise entry={entry} workout={w} /> : <SlotList />}</div>
      <RestBar />
    </div>
  );
}

function SlotList() {
  const w = activeWorkout.value!;
  const [picking, setPicking] = useState(false);
  const elapsed = (nowSec.value - Date.parse(w.startedAt)) / 1000;
  const anySets = w.entries.some((e) => e.sets.length > 0);

  const finish = () => {
    const done = finishWorkout();
    if (done) summaryWorkoutId.value = done.id;
    else workoutOpen.value = false;
  };

  return (
    <div>
      <Header
        left={
          <button class="icon-btn" onClick={() => (workoutOpen.value = false)} aria-label="Minimize">
            <IconDown />
          </button>
        }
        title={
          <span>
            {w.name} <span class="muted num" style={{ fontWeight: 500 }}>{fmtClock(elapsed)}</span>
          </span>
        }
        right={
          <button class="text-btn" onClick={finish}>
            Finish
          </button>
        }
      />
      <DragList
        items={w.entries}
        keyOf={(e) => e.id}
        onReorder={moveEntry}
        handleIcon={<IconGrip size={20} />}
        render={(entry, handle, dragging) => <SlotCard entry={entry} handle={handle} dragging={dragging} />}
      />
      {w.entries.length === 0 && <div class="empty">Add the first exercise.</div>}
      <div class="pad" style={{ marginTop: 16 }}>
        <button class="btn ghost block" onClick={() => setPicking(true)}>
          <IconPlus size={18} /> Add exercise
        </button>
      </div>
      <div class="pad" style={{ marginTop: 32 }}>
        {anySets ? (
          <ConfirmButton label="Discard workout" confirmLabel="Tap again to delete every set of this workout" onConfirm={() => { discardWorkout(); workoutOpen.value = false; }} />
        ) : (
          <button class="btn danger block" onClick={() => { discardWorkout(); workoutOpen.value = false; }}>
            Cancel workout
          </button>
        )}
      </div>
      {picking && (
        <ExercisePicker
          title="Add exercise"
          onClose={() => setPicking(false)}
          onPick={(ex) => {
            setPicking(false);
            loggingEntryId.value = addEntry(ex.id);
          }}
        />
      )}
    </div>
  );
}

function SlotCard(props: { entry: Entry; handle: preact.ComponentChildren; dragging: boolean }) {
  const { entry } = props;
  const ex = entry.exerciseId ? exercisesById.value.get(entry.exerciseId) : undefined;
  const working = entry.sets.filter((s) => !s.warmup);
  return (
    <div class={`slot-card ${props.dragging ? 'dragging' : ''}`}>
      {props.handle}
      <button class="body" style={{ display: 'flex', alignItems: 'center', gap: 12 }} onClick={() => (loggingEntryId.value = entry.id)}>
        {ex ? (
          <BodyIcon primary={ex.primary} secondary={ex.secondary} loadType={ex.loadType} size={44} />
        ) : (
          <span style={{ width: 44, height: 44, borderRadius: 10, border: '1px dashed var(--line)', flexShrink: 0 }} />
        )}
        <span style={{ flex: 1, minWidth: 0 }}>
          {ex ? <div class="name" style={{ fontWeight: 600 }}>{ex.name}</div> : <div class="pick">Pick an exercise</div>}
          <div class="small muted num" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {working.length
              ? working.map((s) => fmtSet(s.weight, s.reps, s.partials)).join('  ')
              : ex
                ? `${entry.repMin}–${entry.repMax} reps`
                : entry.pool.map((id) => exercisesById.value.get(id)?.name ?? '?').join(' / ')}
          </div>
        </span>
        <IconChevron class="chev" />
      </button>
    </div>
  );
}

/** The shrunken workout above the tabs. */
export function WorkoutBar() {
  const w = activeWorkout.value;
  if (!w || workoutOpen.value) return null;
  const elapsed = (nowSec.value - Date.parse(w.startedAt)) / 1000;
  const r = rest.value;
  const left = r ? remainingSec(r, nowSec.value) : null;
  return (
    <button class="workout-bar" onClick={() => openWorkout(loggingEntryId.value)}>
      <span class="pulse" />
      <span style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600 }}>{w.name}</div>
        <div class="small muted num">{fmtClock(elapsed)}</div>
      </span>
      {left !== null && (
        <span class={`num ${left <= 0 ? 'accent' : ''}`} style={{ fontSize: 20, fontWeight: 700 }}>
          {left <= 0 ? `+${fmtClock(-left)}` : fmtClock(left)}
        </span>
      )}
    </button>
  );
}
