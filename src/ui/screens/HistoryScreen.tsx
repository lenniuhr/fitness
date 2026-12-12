// History: workouts by date (each editable afterwards), and every exercise
// with its last session, leading to the exercise detail.

import { useState } from 'preact/hooks';
import { fmtClock, fmtDate } from '../../core/format';
import { workingSets } from '../../core/suggest';
import { push } from '../../state/nav';
import { exercises, finishedWorkouts } from '../../state/store';
import { BodyIcon } from '../BodyIcon';
import { Header, Segmented } from '../components';
import { IconChevron } from '../icons';

type Mode = 'workouts' | 'exercises';
let lastMode: Mode = 'workouts';

export function HistoryScreen() {
  const [mode, setMode] = useState<Mode>(lastMode);
  const change = (m: Mode) => {
    lastMode = m;
    setMode(m);
  };
  return (
    <div>
      <Header title="History" />
      <Segmented
        value={mode}
        onChange={change}
        options={[
          { value: 'workouts', label: 'Workouts' },
          { value: 'exercises', label: 'Exercises' },
        ]}
      />
      {mode === 'workouts' ? <WorkoutList /> : <ExerciseList />}
    </div>
  );
}

function WorkoutList() {
  const list = finishedWorkouts.value;
  if (list.length === 0) return <div class="empty">Finished workouts show up here.</div>;
  let month = '';
  return (
    <div>
      {list.map((w) => {
        const d = new Date(w.startedAt);
        const m = d.toLocaleString('en', { month: 'long', year: 'numeric' });
        const header = m !== month ? m : null;
        month = m;
        const sets = w.entries.reduce((n, e) => n + workingSets(e.sets).length, 0);
        const dur = w.finishedAt ? (Date.parse(w.finishedAt) - Date.parse(w.startedAt)) / 1000 : 0;
        return (
          <div key={w.id}>
            {header && <div class="section-label">{header}</div>}
            <button class="list-row" onClick={() => push({ kind: 'workoutDetail', id: w.id })}>
              <div class="grow">
                <div class="name">{w.name}</div>
                <div class="sub num">
                  {fmtDate(w.startedAt)} · {w.entries.length} {w.entries.length === 1 ? 'exercise' : 'exercises'} · {sets} sets · {fmtClock(dur)}
                </div>
              </div>
              <IconChevron class="chev" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

function ExerciseList() {
  const lastByExercise = new Map<string, { at: string; count: number }>();
  for (const w of finishedWorkouts.value)
    for (const e of w.entries) {
      if (!e.exerciseId) continue;
      const cur = lastByExercise.get(e.exerciseId);
      if (cur) cur.count++;
      else lastByExercise.set(e.exerciseId, { at: w.startedAt, count: 1 });
    }
  const list = [...exercises.value].sort((a, b) => {
    const la = lastByExercise.get(a.id)?.at ?? '';
    const lb = lastByExercise.get(b.id)?.at ?? '';
    return la === lb ? a.name.localeCompare(b.name) : la < lb ? 1 : -1;
  });
  return (
    <div class="list">
      {list.map((ex) => {
        const info = lastByExercise.get(ex.id);
        return (
          <button key={ex.id} class="list-row" onClick={() => push({ kind: 'exerciseDetail', id: ex.id })}>
            <BodyIcon primary={ex.primary} secondary={ex.secondary} loadType={ex.loadType} size={40} />
            <div class="grow">
              <div class="name">{ex.name}</div>
              <div class="sub">{info ? `${info.count} sessions · last ${fmtDate(info.at)}` : 'Not done yet'}</div>
            </div>
            <IconChevron class="chev" />
          </button>
        );
      })}
    </div>
  );
}
