// Add or edit an exercise. Rule: a new exercise for another movement or grip;
// another manufacturer's machine is only another machine of the same exercise.
// The eight anchors are locked: only name and machines can change.

import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { clock } from '../../core/clock';
import { applyExerciseForm, toggleMuscle } from '../../core/exerciseForm';
import { newId } from '../../core/ids';
import { canSplit, storedMachine } from '../../core/machines';
import { LOAD_TYPES, LOAD_TYPE_LABELS, MUSCLES, MUSCLE_LABELS, type Exercise, type LoadType, type Machine, type MuscleId } from '../../core/types';
import { machineInUse } from '../../state/machines';
import { pop } from '../../state/nav';
import { deleteExercise, exerciseInUse, exercisesById, saveExercise } from '../../state/store';
import { BodyIcon } from '../BodyIcon';
import { ConfirmButton, Screen, Sheet } from '../components';
import { IconCheck, IconChevron, IconClose, IconPlus } from '../icons';
import { NewMachine } from '../MachineSheet';

/** With `onDone` it sits on top of the exercise picker and hands over the new exercise, or nothing when left with Back. */
export function ExerciseEditor(props: { id?: string; name?: string; onDone?: (ex?: Exercise) => void }) {
  const existing = props.id ? exercisesById.value.get(props.id) : undefined;
  const [name, setName] = useState(existing?.name ?? props.name ?? '');
  // Empty for a new exercise: the first tap decides the main muscle.
  const [muscles, setMuscles] = useState<MuscleId[]>(existing ? [existing.primary, ...existing.secondary] : []);
  const [loadType, setLoadType] = useState<LoadType>(existing?.loadType ?? 'machine');
  const [machines, setMachines] = useState<Machine[]>(existing?.machines ?? []);
  const [open, setOpen] = useState<'muscles' | 'load' | 'machines' | 'newMachine' | null>(null);
  const close = () => setOpen(null);
  const locked = !!existing?.anchor;
  const valid = name.trim().length > 0 && muscles.length > 0;

  const save = () => {
    if (!valid) return;
    const ex = applyExerciseForm({ name, muscles, loadType, machines }, existing, { id: newId(), createdAt: clock.nowIso() });
    saveExercise(ex);
    if (props.onDone) props.onDone(ex);
    else pop();
  };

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
        {muscles.length ? <BodyIcon primary={muscles[0]} secondary={muscles.slice(1)} size={96} /> : <span class="icon-placeholder" style={{ width: 96, height: 96 }} />}
      </div>
      <div class="field">
        <label>Name</label>
        <input class="text-input" value={name} placeholder="e.g. Lat Pulldown (Neutral Grip)" onInput={(e) => setName((e.target as HTMLInputElement).value)} />
      </div>
      <Row label="Muscles" disabled={locked} onClick={() => setOpen('muscles')}>
        {muscles.length ? MUSCLE_LABELS[muscles[0]] : <span class="muted">Choose</span>}
        {muscles.length > 1 && <span class="muted"> + {muscles.slice(1).map((m) => MUSCLE_LABELS[m]).join(', ')}</span>}
      </Row>
      <Row label="Load" disabled={locked} onClick={() => setOpen('load')}>
        {LOAD_TYPE_LABELS[loadType]}
      </Row>
      {existing && canSplit({ loadType }) && (
        <Row label="Machines" onClick={() => setOpen(machines.length ? 'machines' : 'newMachine')}>
          {machines.length ? machines.map((m) => m.name).join(', ') : <span class="muted">Add</span>}
        </Row>
      )}
      {locked && (
        <div class="hint quiet" style={{ marginTop: 16 }}>
          This is an anchor lift for the strength levels, so its muscles and load type are fixed.
        </div>
      )}

      {open === 'muscles' && (
        <Sheet title="Muscles" onClose={close}>
          <div class="pad small muted">Tap them in order. 1 is the main muscle, the others count half.</div>
          {MUSCLES.map((m) => {
            const place = muscles.indexOf(m) + 1;
            return (
              <button key={m} class="list-row" aria-pressed={place > 0} onClick={() => setMuscles((list) => toggleMuscle(list, m))}>
                <span class="grow">{MUSCLE_LABELS[m]}</span>
                {place === 1 && <span class="small muted">Main</span>}
                <span class={`place ${place === 1 ? 'main' : place ? 'on' : ''}`}>{place || ''}</span>
              </button>
            );
          })}
          <Done onClick={close} />
        </Sheet>
      )}
      {open === 'load' && (
        <Sheet title="Load" onClose={close}>
          {LOAD_TYPES.map((l) => (
            <button
              key={l}
              class="list-row"
              aria-pressed={l === loadType}
              onClick={() => {
                setLoadType(l);
                close();
              }}
            >
              <span class="grow">{LOAD_TYPE_LABELS[l]}</span>
              {l === loadType && (
                <span class="accent">
                  <IconCheck size={22} />
                </span>
              )}
            </button>
          ))}
        </Sheet>
      )}
      {existing && open === 'machines' && (
        <Sheet title="Machines" onClose={close}>
          <div class="pad stack" style={{ gap: 8 }}>
            <div class="small muted">Each keeps its own weights.</div>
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
            <button class="btn block" onClick={() => setOpen('newMachine')}>
              <IconPlus size={18} /> Add machine
            </button>
          </div>
          <Done onClick={close} />
        </Sheet>
      )}
      {existing && open === 'newMachine' && (
        <NewMachine
          ex={existing}
          onClose={close}
          onPick={(id) => {
            // It is saved already; the form only has to know it, so that Save keeps it.
            const added = storedMachine(exercisesById.value.get(existing.id) ?? existing, id);
            if (added) setMachines((list) => (list.some((x) => x.id === added.id) ? list : [...list, added]));
            setOpen('machines');
          }}
        />
      )}
      {existing && !locked && (
        <div class="pad" style={{ marginTop: 24 }}>
          {inUse ? (
            <div class="small muted">This exercise is used in a workout or in a routine, so it cannot be deleted.</div>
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

/** One line of the form: what is set, and a tap to change it. */
function Row(props: { label: string; disabled?: boolean; onClick: () => void; children: ComponentChildren }) {
  return (
    <button class="list-row" disabled={props.disabled} onClick={props.onClick}>
      <span class="muted">{props.label}</span>
      <span class="grow" style={{ textAlign: 'right' }}>
        {props.children}
      </span>
      {!props.disabled && <IconChevron class="chev" />}
    </button>
  );
}

const Done = (props: { onClick: () => void }) => (
  <div class="sheet-done">
    <button class="btn primary block" onClick={props.onClick}>
      Done
    </button>
  </div>
);
