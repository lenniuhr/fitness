// A finished workout, editable afterwards. It shows the same cards as the
// running one: every set can be changed, sets and exercises are removed by
// swiping left. Name, end time and deleting the workout are at the bottom.

import { endAt } from '../../core/endTime';
import { fmtMinutes, fmtShortDate, fmtTime } from '../../core/format';
import { newId } from '../../core/ids';
import type { Entry, SetLog } from '../../core/types';
import { pop, push } from '../../state/nav';
import { previousSets } from '../../state/setRows';
import { deleteWorkout, exercisesById, inspectMode, saveWorkout, workouts } from '../../state/store';
import { DEFAULT_REPS } from '../../core/suggest';
import { ConfirmButton, Header, Screen } from '../components';
import { SwipeRow } from '../SwipeRow';
import { EntryHead, setNumbers, SetRow, SetTable } from '../workout/SetTable';

export function WorkoutDetail(props: { id: string }) {
  const w = workouts.value.find((x) => x.id === props.id);
  if (!w) return <Header back title="Workout" />;

  const save = saveWorkout;
  const updateEntry = (entryId: string, fn: (e: Entry) => Entry) => save({ ...w, entries: w.entries.map((e) => (e.id === entryId ? fn(e) : e)) });
  const updateSetIn = (entryId: string, setId: string, patch: Partial<SetLog>) =>
    updateEntry(entryId, (e) => ({ ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }));

  return (
    <Screen
      back
      title={
        <span>
          {w.name} <span class="muted" style={{ fontWeight: 500 }}>{fmtShortDate(w.startedAt)}</span>
        </span>
      }
    >
      {w.entries.map((entry) => {
        const ex = entry.exerciseId ? exercisesById.value.get(entry.exerciseId) : undefined;
        const { sets } = entry;
        const numbers = setNumbers(sets);
        const previous = ex ? previousSets(w, entry, ex) : [];
        const removeEntry = () => save({ ...w, entries: w.entries.filter((e) => e.id !== entry.id) });
        const addSet = () => {
          const last = sets.at(-1);
          // A new set goes one second after the last one, so it stays inside the workout.
          const at = new Date(Date.parse(last?.loggedAt ?? w.startedAt) + 1000).toISOString();
          updateEntry(entry.id, (e) => ({ ...e, sets: [...e.sets, { id: newId(), weight: last?.weight ?? 0, reps: last?.reps ?? DEFAULT_REPS, warmup: false, loggedAt: at }] }));
        };
        return (
          <section key={entry.id} class="entry-card">
            <SwipeRow label={`Remove ${ex?.name ?? 'exercise'}`} onRemove={removeEntry}>
              <button style={{ width: '100%', textAlign: 'left' }} onClick={() => ex && push({ kind: 'exerciseDetail', id: ex.id })}>
                <EntryHead ex={ex} bucket={entry.fatigueBucket} />
              </button>
            </SwipeRow>
            {inspectMode.value && <div class="inspect pad">fatigue score {entry.fatigueScore?.toFixed(2) ?? '–'}</div>}
            <SetTable onAdd={addSet}>
              {sets.map((s, i) => {
                const no = numbers[i];
                return (
                  <SwipeRow
                    key={s.id}
                    label="Remove set"
                    onRemove={() => (sets.length > 1 ? updateEntry(entry.id, (e) => ({ ...e, sets: e.sets.filter((x) => x.id !== s.id) })) : removeEntry())}
                  >
                    <SetRow ex={ex} set={s} no={no} previous={no ? previous[no - 1] : undefined} onChange={(patch) => updateSetIn(entry.id, s.id, patch)} />
                  </SwipeRow>
                );
              })}
            </SetTable>
          </section>
        );
      })}

      <div class="field">
        <label>Name</label>
        <input class="text-input" value={w.name} onChange={(e) => save({ ...w, name: (e.target as HTMLInputElement).value || w.name })} />
      </div>
      {w.finishedAt && (
        <div class="field">
          <label>Ended</label>
          <input
            class="text-input"
            type="time"
            value={fmtTime(w.finishedAt)}
            onChange={(e) => {
              const finishedAt = endAt(w.startedAt, (e.target as HTMLInputElement).value);
              if (finishedAt) save({ ...w, finishedAt });
            }}
            // A refused time goes back only here: the iPhone's wheel reports every value it passes.
            onBlur={(e) => ((e.target as HTMLInputElement).value = fmtTime(w.finishedAt!))}
          />
          <span class="small muted num">
            Started {fmtTime(w.startedAt)} · {fmtMinutes(w)}
          </span>
        </div>
      )}

      <div class="pad" style={{ marginTop: 36 }}>
        <ConfirmButton
          label="Delete workout"
          confirmLabel="Tap again to delete this workout"
          onConfirm={() => {
            deleteWorkout(w.id);
            pop();
          }}
        />
      </div>
    </Screen>
  );
}
