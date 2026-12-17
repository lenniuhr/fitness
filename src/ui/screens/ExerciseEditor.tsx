// Add or edit an exercise. Rule: a new exercise for another movement or grip;
// another manufacturer's machine is only another machine of the same exercise.
// The eight anchors are locked: only name, details and machines can change.

import { useState } from 'preact/hooks';
import { clock } from '../../core/clock';
import { applyExerciseForm } from '../../core/exerciseForm';
import { newId } from '../../core/ids';
import { canSplit, machineOf } from '../../core/machines';
import { LOAD_TYPES, LOAD_TYPE_LABELS, MUSCLES, MUSCLE_LABELS, type Exercise, type LoadType, type Machine, type MuscleId } from '../../core/types';
import { machineInUse } from '../../state/machines';
import { pop } from '../../state/nav';
import { deleteExercise, exerciseInUse, exercisesById, saveExercise } from '../../state/store';
import { BodyIcon } from '../BodyIcon';
import { ConfirmButton, Screen } from '../components';
import { IconClose, IconPlus } from '../icons';
import { NewMachine } from '../MachineSheet';

/** With `onDone` it sits on top of the exercise picker and hands over the new exercise, or nothing when left with Back. */
export function ExerciseEditor(props: { id?: string; name?: string; onDone?: (ex?: Exercise) => void }) {
  const existing = props.id ? exercisesById.value.get(props.id) : undefined;
  const [name, setName] = useState(existing?.name ?? props.name ?? '');
  const [primary, setPrimary] = useState<MuscleId>(existing?.primary ?? 'chest');
  const [secondary, setSecondary] = useState<MuscleId[]>(existing?.secondary ?? []);
  const [loadType, setLoadType] = useState<LoadType>(existing?.loadType ?? 'machine');
  const [note, setNote] = useState(existing?.note ?? '');
  const [machines, setMachines] = useState<Machine[]>(existing?.machines ?? []);
  const [adding, setAdding] = useState(false);
  const locked = !!existing?.anchor;
  const valid = name.trim().length > 0;

  const save = () => {
    if (!valid) return;
    const ex = applyExerciseForm({ name, primary, secondary, loadType, note, machines }, existing, { id: newId(), createdAt: clock.nowIso() });
    saveExercise(ex);
    if (props.onDone) props.onDone(ex);
    else pop();
  };

  const toggleSecondary = (m: MuscleId) => setSecondary((s) => (s.includes(m) ? s.filter((x) => x !== m) : [...s, m]));
  const inUse = existing ? exerciseInUse(existing.id) : false;

  return (
    <Screen
      back={props.onDone ? () => props.onDone?.() : true}
      title={existing ? 'Edit exercise' : 'New exercise'}
      right={
        <button class="text-btn" disabled={!valid} onClick={save}>
          Save
        </button>
      }
    >
      <div style={{ display: 'flex', justifyContent: 'center', padding: 8 }}>
        <BodyIcon primary={primary} secondary={secondary} size={96} />
      </div>
      <div class="field">
        <label>Name</label>
        <input class="text-input" value={name} placeholder="e.g. Lat Pulldown (Neutral Grip)" onInput={(e) => setName((e.target as HTMLInputElement).value)} />
      </div>
      <div class="field">
        <label>Details (optional)</label>
        <input class="text-input" value={note} placeholder="e.g. seat height, grip width" onInput={(e) => setNote((e.target as HTMLInputElement).value)} />
      </div>
      {existing && canSplit(existing) && (
        <div class="field">
          <span class="label">Machines (each keeps its own weights)</span>
          <div class="stack" style={{ gap: 8 }}>
            {machines.map((m, i) => (
              <div key={m.id} style={{ display: 'flex', gap: 8 }}>
                <input
                  class="text-input"
                  aria-label={`Machine ${i + 1}`}
                  value={m.name}
                  onInput={(e) => {
                    const { value } = e.target as HTMLInputElement;
                    setMachines((list) => list.map((x) => (x.id === m.id ? { ...x, name: value } : x)));
                  }}
                />
                {!machineInUse(existing, m.id) && (
                  <button class="icon-btn muted" aria-label={`Remove machine ${i + 1}`} onClick={() => setMachines((list) => list.filter((x) => x.id !== m.id))}>
                    <IconClose size={18} />
                  </button>
                )}
              </div>
            ))}
            <button class="btn block" onClick={() => setAdding(true)}>
              <IconPlus size={18} /> Add machine
            </button>
          </div>
        </div>
      )}
      {existing && adding && (
        <NewMachine
          ex={existing}
          onClose={() => setAdding(false)}
          onPick={(id) => {
            // It is saved already; the form only has to know it, so that Save keeps it.
            const added = machineOf(exercisesById.value.get(existing.id) ?? existing, id);
            if (added) setMachines((list) => (list.some((x) => x.id === added.id) ? list : [...list, added]));
            setAdding(false);
          }}
        />
      )}
      {locked ? (
        <div class="hint quiet">This is an anchor lift for the strength levels, so its muscles and load type are fixed.</div>
      ) : (
        <>
          <div class="field">
            <span class="label">Primary muscle</span>
            <div class="chips">
              {MUSCLES.map((m) => (
                <button key={m} class={`chip ${primary === m ? 'on' : ''}`} onClick={() => setPrimary(m)}>
                  {MUSCLE_LABELS[m]}
                </button>
              ))}
            </div>
          </div>
          <div class="field">
            <span class="label">Secondary muscles (each counts half)</span>
            <div class="chips">
              {MUSCLES.filter((m) => m !== primary).map((m) => (
                <button key={m} class={`chip ${secondary.includes(m) ? 'on' : ''}`} onClick={() => toggleSecondary(m)}>
                  {MUSCLE_LABELS[m]}
                </button>
              ))}
            </div>
          </div>
          <div class="field">
            <span class="label">Load</span>
            <div class="chips">
              {LOAD_TYPES.map((l) => (
                <button key={l} class={`chip ${loadType === l ? 'on' : ''}`} onClick={() => setLoadType(l)}>
                  {LOAD_TYPE_LABELS[l]}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
      {existing && !locked && (
        <div class="pad" style={{ marginTop: 24 }}>
          {inUse ? (
            <div class="small muted">This exercise is used in History or in a routine, so it cannot be deleted.</div>
          ) : (
            <ConfirmButton
              label="Delete exercise"
              confirmLabel="Tap again to delete"
              onConfirm={() => {
                deleteExercise(existing.id);
                pop();
                pop();
              }}
            />
          )}
        </div>
      )}
    </Screen>
  );
}
