// The running workout as a full-screen layer, all on one level: every slot is a
// card with its exercise choice and set rows, so picking, ticking and adding
// sets never opens another screen. "Reorder" collapses the cards into short
// draggable rows, "+" adds exercises outside the plan, the rest timer sits at
// the bottom and "Finish" at the top. Shrinking the layer leaves a bar above
// the tabs, like a music player.

import { useEffect, useState } from 'preact/hooks';
import { fmtClock, fmtSet } from '../../core/format';
import type { Entry, Workout } from '../../core/types';
import { openWorkout, summaryWorkoutId, workoutOpen } from '../../state/nav';
import { remainingSec, rest } from '../../state/rest';
import { activeWorkout, exercisesById, nowSec } from '../../state/store';
import { addEntry, discardWorkout, finishWorkout, moveEntry } from '../../state/workout';
import { BodyIcon } from '../BodyIcon';
import { ConfirmButton, Header } from '../components';
import { DragList } from '../DragList';
import { ExercisePicker } from '../ExercisePicker';
import { IconDown, IconGrip, IconOpen, IconPlus, IconTrash } from '../icons';
import { EntryCard, entryDomId } from './EntryCard';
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
  if (!activeWorkout.value) return null;
  return (
    <div class="overlay">
      <div class="overlay-inner">
        <WorkoutList />
      </div>
      <RestBar />
    </div>
  );
}

/**
 * The entry being worked on: the one holding the most recently logged set,
 * else the first entry with a chosen exercise. Only its next row is accented.
 */
function activeEntryId(w: Workout): string | undefined {
  let id: string | undefined;
  let latest = '';
  for (const e of w.entries) {
    for (const s of e.sets) {
      if (s.loggedAt > latest) {
        latest = s.loggedAt;
        id = e.id;
      }
    }
  }
  return id ?? w.entries.find((e) => e.exerciseId)?.id;
}

function scrollToEntry(entryId: string, smooth: boolean) {
  // After a render: the card may only exist once the state change has painted.
  requestAnimationFrame(() => {
    document.getElementById(entryDomId(entryId))?.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' });
  });
}

function WorkoutList() {
  const w = activeWorkout.value!;
  const [picking, setPicking] = useState(false);
  const [reordering, setReordering] = useState(false);
  const elapsed = (nowSec.value - Date.parse(w.startedAt)) / 1000;
  const anySets = w.entries.some((e) => e.sets.length > 0);
  const activeId = activeEntryId(w);

  // Reopening the workout from the bar lands on the card being worked on,
  // not on the top of a long list.
  useEffect(() => {
    if (activeId && activeId !== w.entries[0]?.id) scrollToEntry(activeId, false);
  }, []);

  const finish = () => {
    const done = finishWorkout();
    if (done) summaryWorkoutId.value = done.id;
    else workoutOpen.value = false;
  };

  const startReorder = () => {
    setReordering(true);
    document.querySelector('.overlay')?.scrollTo({ top: 0 });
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
      {reordering ? (
        // Full cards are too tall to drag on a phone screen, so reordering
        // works on one short row per exercise.
        <DragList
          items={w.entries}
          keyOf={(e) => e.id}
          onReorder={moveEntry}
          handleIcon={<IconGrip size={20} />}
          render={(entry, handle, dragging) => <SlotRow entry={entry} handle={handle} dragging={dragging} />}
        />
      ) : (
        w.entries.map((entry) => <EntryCard key={entry.id} entry={entry} workout={w} active={entry.id === activeId} />)
      )}
      {w.entries.length === 0 && <div class="empty">Add the first exercise.</div>}
      <div class="pad" style={{ marginTop: 16, display: 'flex', gap: 8 }}>
        {reordering ? (
          <button class="btn primary block" onClick={() => setReordering(false)}>
            Done
          </button>
        ) : (
          <>
            <button class="btn ghost" style={{ flex: 1 }} onClick={() => setPicking(true)}>
              <IconPlus size={18} /> Add exercise
            </button>
            {w.entries.length > 1 && (
              <button class="btn ghost" style={{ flex: 1 }} onClick={startReorder}>
                <IconGrip size={18} /> Reorder
              </button>
            )}
          </>
        )}
      </div>
      {!reordering && (
        <div class="pad" style={{ marginTop: 32 }}>
          {anySets ? (
            <ConfirmButton label="Discard workout" confirmLabel="Tap again to delete every set of this workout" onConfirm={() => { discardWorkout(); workoutOpen.value = false; }} />
          ) : (
            <button class="btn danger block" onClick={() => { discardWorkout(); workoutOpen.value = false; }}>
              Cancel workout
            </button>
          )}
        </div>
      )}
      {picking && (
        <ExercisePicker
          title="Add exercise"
          onClose={() => setPicking(false)}
          onPick={(ex) => {
            setPicking(false);
            scrollToEntry(addEntry(ex.id), true);
          }}
        />
      )}
    </div>
  );
}

/** One short draggable row per exercise, used only while reordering. */
function SlotRow(props: { entry: Entry; handle: preact.ComponentChildren; dragging: boolean }) {
  const { entry } = props;
  const ex = entry.exerciseId ? exercisesById.value.get(entry.exerciseId) : undefined;
  const working = entry.sets.filter((s) => !s.warmup);
  return (
    <div class={`slot-card ${props.dragging ? 'dragging' : ''}`}>
      {props.handle}
      <div class="body" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {ex ? <BodyIcon primary={ex.primary} secondary={ex.secondary} loadType={ex.loadType} size={40} /> : <span class="icon-placeholder" style={{ width: 40, height: 40 }} />}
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
      </div>
    </div>
  );
}

/**
 * The shrunken workout above the tabs: open on the left, delete on the right.
 * WHY deleting asks first: the bar sits right above the tabs, where a stray
 * thumb would otherwise wipe every set of the running workout. The question
 * replaces the bar content and goes away by itself after a few seconds.
 */
export function WorkoutBar() {
  const [asking, setAsking] = useState(false);
  const w = activeWorkout.value;
  const visible = !!w && !workoutOpen.value;

  useEffect(() => {
    if (!asking) return;
    const t = setTimeout(() => setAsking(false), 5000);
    return () => clearTimeout(t);
  }, [asking]);
  // Opening the workout while the question shows must not leave it waiting here.
  useEffect(() => {
    if (!visible) setAsking(false);
  }, [visible]);

  if (!w || !visible) return null;

  if (asking) {
    return (
      <div class="workout-bar">
        <span style={{ flex: 1, minWidth: 0, paddingLeft: 16, fontWeight: 600 }}>Delete this workout?</span>
        <button class="btn small ghost" onClick={() => setAsking(false)}>
          Keep
        </button>
        <button
          class="btn small danger"
          style={{ marginRight: 10 }}
          onClick={() => {
            setAsking(false);
            discardWorkout();
          }}
        >
          Delete
        </button>
      </div>
    );
  }

  const elapsed = (nowSec.value - Date.parse(w.startedAt)) / 1000;
  const r = rest.value;
  const left = r ? remainingSec(r, nowSec.value) : null;
  return (
    <div class="workout-bar">
      {/* Everything except the trash opens the workout, so the target stays large. */}
      <button class="open" onClick={() => openWorkout()} aria-label={`Open ${w.name}`}>
        <IconOpen size={22} />
        <span class="pulse" />
        <span style={{ flex: 1, minWidth: 0 }}>
          <div class="name">{w.name}</div>
          <div class="small muted num">{fmtClock(elapsed)}</div>
        </span>
        {left !== null && (
          <span class={`num ${left <= 0 ? 'accent' : ''}`} style={{ fontSize: 20, fontWeight: 700 }}>
            {left <= 0 ? `+${fmtClock(-left)}` : fmtClock(left)}
          </span>
        )}
      </button>
      <button class="icon-btn danger" onClick={() => setAsking(true)} aria-label="Delete workout">
        <IconTrash size={20} />
      </button>
    </div>
  );
}
