// A finished workout, editable afterwards: name, start time, every set, and
// removing sets, exercises or the whole workout. Fatigue scores are recomputed
// after each edit, because removing a set changes what came before later ones.

import { fmtDate, fmtTime } from '../../core/format';
import { recomputeFatigue } from '../../core/fatigue';
import { newId } from '../../core/ids';
import { BUCKET_LABELS, type Entry, type SetLog, type Workout } from '../../core/types';
import { pop, push } from '../../state/nav';
import { deleteWorkout, exercisesById, inspectMode, saveWorkout, workouts } from '../../state/store';
import { BodyIcon } from '../BodyIcon';
import { ConfirmButton, Header, Stepper } from '../components';
import { WEIGHT_STEP } from '../workout/LogExercise';

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function WorkoutDetail(props: { id: string }) {
  const w = workouts.value.find((x) => x.id === props.id);
  if (!w) return <Header back title="Workout" />;

  const save = (next: Workout) => saveWorkout(recomputeFatigue(next, exercisesById.value));
  const updateEntry = (entryId: string, fn: (e: Entry) => Entry) => save({ ...w, entries: w.entries.map((e) => (e.id === entryId ? fn(e) : e)) });
  const updateSetIn = (entryId: string, setId: string, patch: Partial<SetLog>) =>
    updateEntry(entryId, (e) => ({ ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }));

  /**
   * Moving the start time shifts every set by the same amount, so the workout
   * keeps its internal order and fatigue scores, just on another date.
   */
  const moveStart = (value: string) => {
    const ms = new Date(value).getTime();
    if (Number.isNaN(ms)) return;
    const delta = ms - Date.parse(w.startedAt);
    const shift = (iso: string) => new Date(Date.parse(iso) + delta).toISOString();
    save({
      ...w,
      startedAt: shift(w.startedAt),
      finishedAt: w.finishedAt ? shift(w.finishedAt) : undefined,
      entries: w.entries.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s, loggedAt: shift(s.loggedAt) })) })),
    });
  };

  return (
    <div>
      <Header back title={fmtDate(w.startedAt)} />
      <div class="field">
        <label>Name</label>
        <input class="text-input" value={w.name} onChange={(e) => save({ ...w, name: (e.target as HTMLInputElement).value || w.name })} />
      </div>
      <div class="field">
        <label>Started</label>
        <input class="text-input" type="datetime-local" value={toLocalInput(w.startedAt)} onChange={(e) => moveStart((e.target as HTMLInputElement).value)} />
        <span class="small faint">
          {fmtTime(w.startedAt)}–{w.finishedAt ? fmtTime(w.finishedAt) : '…'}
        </span>
      </div>

      {w.entries.map((entry) => {
        const ex = entry.exerciseId ? exercisesById.value.get(entry.exerciseId) : undefined;
        const sets = [...entry.sets].sort((a, b) => (a.loggedAt < b.loggedAt ? -1 : 1));
        let n = 0;
        return (
          <div key={entry.id} style={{ marginTop: 20 }}>
            <button class="list-row" style={{ borderTop: '1px solid var(--line)' }} onClick={() => ex && push({ kind: 'exerciseDetail', id: ex.id })}>
              {ex && <BodyIcon primary={ex.primary} secondary={ex.secondary} loadType={ex.loadType} size={36} />}
              <span class="grow name">{ex?.name ?? 'Unknown exercise'}</span>
              {entry.fatigueBucket && <span class={`badge ${entry.fatigueBucket === 'fresh' ? '' : 'warn'}`}>{BUCKET_LABELS[entry.fatigueBucket]}</span>}
            </button>
            {inspectMode.value && <div class="inspect pad">fatigue score {entry.fatigueScore?.toFixed(2) ?? '–'}</div>}
            {sets.map((s) => (
              <div key={s.id} class="set-row" style={{ gridTemplateColumns: '28px 1fr 1fr auto 40px' }}>
                <div class={`idx ${s.warmup ? 'w' : ''}`}>{s.warmup ? 'W' : ++n}</div>
                <Stepper value={s.weight} step={ex ? WEIGHT_STEP[ex.loadType] : 2.5} min={ex?.loadType === 'bodyweight' ? -150 : 0} unit="kg" onChange={(v) => updateSetIn(entry.id, s.id, { weight: v })} />
                <Stepper value={s.reps} step={1} min={0} unit="reps" decimals={false} format={String} onChange={(v) => updateSetIn(entry.id, s.id, { reps: v })} />
                <div class="toggles">
                  <button class={`mini-toggle ${s.warmup ? 'on' : ''}`} onClick={() => updateSetIn(entry.id, s.id, { warmup: !s.warmup })}>
                    W
                  </button>
                  <button
                    class={`mini-toggle ${s.partials ? 'on' : ''}`}
                    onClick={() => updateSetIn(entry.id, s.id, { partials: s.partials ? undefined : 2 })}
                    aria-label="Partial reps"
                  >
                    {s.partials ? `+${s.partials}` : 'P'}
                  </button>
                </div>
                <button
                  class="icon-btn"
                  aria-label="Delete set"
                  onClick={() => {
                    const left = entry.sets.filter((x) => x.id !== s.id);
                    if (left.length) updateEntry(entry.id, (e) => ({ ...e, sets: left }));
                    else save({ ...w, entries: w.entries.filter((e) => e.id !== entry.id) });
                  }}
                >
                  ×
                </button>
              </div>
            ))}
            <div class="pad" style={{ marginTop: 8 }}>
              <button
                class="btn small ghost"
                onClick={() => {
                  const lastSet = sets[sets.length - 1];
                  // A new set goes one second after the last one, so the order stays stable.
                  const at = new Date(Date.parse(lastSet?.loggedAt ?? w.startedAt) + 1000).toISOString();
                  updateEntry(entry.id, (e) => ({ ...e, sets: [...e.sets, { id: newId(), weight: lastSet?.weight ?? 0, reps: lastSet?.reps ?? 8, warmup: false, loggedAt: at }] }));
                }}
              >
                Add set
              </button>
            </div>
          </div>
        );
      })}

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
    </div>
  );
}
