// Bottom sheet to choose an exercise: search plus the library grouped by
// primary muscle. Used for adding exercises to a slot pool and to a workout.

import { useMemo, useState } from 'preact/hooks';
import { MUSCLES, MUSCLE_LABELS, type Exercise } from '../core/types';
import { exercises } from '../state/store';
import { BodyIcon } from './BodyIcon';
import { Sheet } from './components';

export function ExercisePicker(props: { title: string; exclude?: string[]; onPick: (ex: Exercise) => void; onClose: () => void; onCreate?: () => void }) {
  const [q, setQ] = useState('');
  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = exercises.value
      .filter((e) => !props.exclude?.includes(e.id))
      .filter((e) => !needle || e.name.toLowerCase().includes(needle) || MUSCLE_LABELS[e.primary].toLowerCase().includes(needle))
      .sort((a, b) => a.name.localeCompare(b.name));
    return MUSCLES.map((m) => ({ muscle: m, items: list.filter((e) => e.primary === m) })).filter((g) => g.items.length);
  }, [q, exercises.value, props.exclude]);

  return (
    <Sheet title={props.title} onClose={props.onClose}>
      <input class="text-input search" placeholder="Search exercises" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} />
      {groups.map((g) => (
        <div key={g.muscle}>
          <div class="section-label" style={{ marginTop: 16 }}>
            {MUSCLE_LABELS[g.muscle]}
          </div>
          {g.items.map((ex) => (
            <button key={ex.id} class="list-row" onClick={() => props.onPick(ex)}>
              <BodyIcon primary={ex.primary} secondary={ex.secondary} loadType={ex.loadType} size={36} />
              <span class="grow name">{ex.name}</span>
            </button>
          ))}
        </div>
      ))}
      {groups.length === 0 && <div class="empty">No exercise matches.</div>}
      {props.onCreate && (
        <div class="pad" style={{ marginTop: 16 }}>
          <button class="btn ghost block" onClick={props.onCreate}>
            New exercise
          </button>
        </div>
      )}
    </Sheet>
  );
}
