// Bottom sheet to choose an exercise: search plus the library grouped by
// primary muscle, or a new exercise made on the spot. Used for adding exercises
// to a slot pool and to a workout.

import { useMemo, useState } from 'preact/hooks';
import { MUSCLES, MUSCLE_LABELS, type Exercise } from '../core/types';
import { exercises } from '../state/store';
import { BodyIcon } from './BodyIcon';
import { Sheet } from './components';
import { IconPlus } from './icons';
import { ExerciseEditor } from './screens/ExerciseEditor';

export function ExercisePicker(props: { title: string; exclude?: string[]; onPick: (ex: Exercise) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = exercises.value
      .filter((e) => !props.exclude?.includes(e.id))
      .filter((e) => !needle || e.name.toLowerCase().includes(needle) || MUSCLE_LABELS[e.primary].toLowerCase().includes(needle))
      .sort((a, b) => a.name.localeCompare(b.name));
    return MUSCLES.map((m) => ({ muscle: m, items: list.filter((e) => e.primary === m) })).filter((g) => g.items.length);
  }, [q, exercises.value, props.exclude]);

  if (creating) {
    return (
      <div class="overlay top">
        <ExerciseEditor name={q.trim()} onDone={(ex) => (ex ? props.onPick(ex) : setCreating(false))} />
      </div>
    );
  }

  return (
    <Sheet title={props.title} onClose={props.onClose}>
      <input class="text-input search" placeholder="Search exercises" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} />
      <div class="pad">
        <button class="btn block" onClick={() => setCreating(true)}>
          <IconPlus size={18} /> New exercise
        </button>
      </div>
      {groups.map((g) => (
        <div key={g.muscle}>
          <div class="section-label" style={{ marginTop: 16 }}>
            {MUSCLE_LABELS[g.muscle]}
          </div>
          {g.items.map((ex) => (
            <button key={ex.id} class="list-row" onClick={() => props.onPick(ex)}>
              <BodyIcon primary={ex.primary} secondary={ex.secondary} size={36} />
              <span class="grow name">{ex.name}</span>
            </button>
          ))}
        </div>
      ))}
      {groups.length === 0 && <div class="empty">No exercise matches.</div>}
    </Sheet>
  );
}
