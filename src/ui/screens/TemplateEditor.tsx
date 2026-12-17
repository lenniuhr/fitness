// Routine editor: name, and per slot the exercise pool and an optional rest
// time. A machine exercise also says which machine to use. Slots are dragged to reorder and swiped left to remove. Changes save as
// they are made.

import { useState } from 'preact/hooks';
import { newId } from '../../core/ids';
import { fmtClock } from '../../core/format';
import { moved } from '../../core/order';
import { canSplit, machineOf } from '../../core/machines';
import type { Slot, Template } from '../../core/types';
import { defaultMachine } from '../../state/machines';
import { pop } from '../../state/nav';
import { deleteTemplate, exercisesById, saveTemplate, settings, templates } from '../../state/store';
import { ConfirmButton, Header, RestStepper, Screen, Sheet } from '../components';
import { DragList } from '../DragList';
import { ExercisePicker } from '../ExercisePicker';
import { IconClose, IconDown, IconGrip, IconPlus } from '../icons';
import { MachineSheet } from '../MachineSheet';
import { SwipeRow } from '../SwipeRow';

export function TemplateEditor(props: { id: string }) {
  const t = templates.value.find((x) => x.id === props.id);
  const [pickingFor, setPickingFor] = useState<string | null>(null);
  const [restFor, setRestFor] = useState<string | null>(null);
  const [machineFor, setMachineFor] = useState<{ slotId: string; exerciseId: string } | null>(null);
  if (!t) return <Header back title="Routine" />;

  const save = (next: Template) => saveTemplate(next);
  const updateSlot = (slotId: string, patch: Partial<Slot>) => {
    // The stored one, because adding a machine can just have changed other slots.
    const latest = templates.value.find((x) => x.id === t.id) ?? t;
    save({ ...latest, slots: latest.slots.map((s) => (s.id === slotId ? { ...s, ...patch } : s)) });
  };
  const addSlot = () => save({ ...t, slots: [...t.slots, { id: newId(), exerciseIds: [] }] });
  const moveSlot = (from: number, to: number) => save({ ...t, slots: moved(t.slots, from, to) });

  const pickingSlot = t.slots.find((s) => s.id === pickingFor);
  const restSlot = t.slots.find((s) => s.id === restFor);
  const machineSlot = t.slots.find((s) => s.id === machineFor?.slotId);
  const machineExercise = machineFor ? exercisesById.value.get(machineFor.exerciseId) : undefined;
  const defaultRest = settings.value.defaultRestSec;
  return (
    <Screen back title={t.name}>
      <div class="field">
        <label>Name</label>
        <input class="text-input" value={t.name} onChange={(e) => save({ ...t, name: (e.target as HTMLInputElement).value.trim() || t.name })} />
      </div>
      <div class="section-label">Slots</div>
      <DragList
        items={t.slots}
        keyOf={(s) => s.id}
        onReorder={moveSlot}
        handleIcon={<IconGrip size={20} />}
        render={(slot, handle, dragging) => (
          <SwipeRow label={`Remove slot ${t.slots.indexOf(slot) + 1}`} onRemove={() => save({ ...t, slots: t.slots.filter((s) => s.id !== slot.id) })}>
            <div class={`slot-card ${dragging ? 'dragging' : ''}`} style={{ alignItems: 'flex-start' }}>
              {handle}
              <div class="body">
                <div class="row-between">
                  <span class="small muted">Slot {t.slots.indexOf(slot) + 1}</span>
                  <button class={`chip num ${slot.restSec === undefined ? 'muted' : ''}`} onClick={() => setRestFor(slot.id)}>
                    Rest {fmtClock(slot.restSec ?? defaultRest)}
                  </button>
                </div>
                <div class="chips">
                  {slot.exerciseIds.map((id) => {
                    const ex = exercisesById.value.get(id);
                    return (
                      <span key={id} class="chip">
                        {ex && canSplit(ex) ? (
                          <button class="with-machine" onClick={() => setMachineFor({ slotId: slot.id, exerciseId: id })}>
                            <span>{ex.name}</span>
                            <span class="details small muted">
                              <span>{machineOf(ex, slot.machines?.[id] ?? defaultMachine(ex))?.name ?? 'Machine'}</span>
                              <IconDown size={14} />
                            </span>
                          </button>
                        ) : (
                          (ex?.name ?? 'Unknown')
                        )}
                        <button class="danger" aria-label="Remove from slot" onClick={() => updateSlot(slot.id, { exerciseIds: slot.exerciseIds.filter((x) => x !== id) })}>
                          <IconClose size={16} />
                        </button>
                      </span>
                    );
                  })}
                  <button class="chip" onClick={() => setPickingFor(slot.id)}>
                    <IconPlus size={14} /> Exercise
                  </button>
                </div>
              </div>
            </div>
          </SwipeRow>
        )}
      />
      <div class="pad" style={{ marginTop: 16 }}>
        <button class="btn block" onClick={addSlot}>
          <IconPlus size={18} /> Add slot
        </button>
      </div>
      <div class="pad stack" style={{ marginTop: 32 }}>
        <ConfirmButton
          label="Delete routine"
          confirmLabel="Tap again to delete this routine"
          onConfirm={() => {
            deleteTemplate(t.id);
            pop();
          }}
        />
        <div class="small muted">Deleting a routine keeps every finished workout in History.</div>
      </div>
      {restSlot && (
        <Sheet title={`Rest in slot ${t.slots.indexOf(restSlot) + 1}`} onClose={() => setRestFor(null)}>
          <div class="pad stack">
            <RestStepper value={restSlot.restSec ?? defaultRest} min={0} onChange={(v) => updateSlot(restSlot.id, { restSec: v })} />
            {restSlot.restSec !== undefined && (
              <button class="btn block" onClick={() => updateSlot(restSlot.id, { restSec: undefined })}>
                Use the default ({fmtClock(defaultRest)})
              </button>
            )}
            <button class="btn primary block" onClick={() => setRestFor(null)}>
              Done
            </button>
          </div>
        </Sheet>
      )}
      {pickingSlot && (
        <ExercisePicker
          title={`Add to slot ${t.slots.indexOf(pickingSlot) + 1}`}
          exclude={pickingSlot.exerciseIds}
          onClose={() => setPickingFor(null)}
          onPick={(ex, machineId) => {
            updateSlot(pickingSlot.id, {
              exerciseIds: [...pickingSlot.exerciseIds, ex.id],
              ...(machineId ? { machines: { ...pickingSlot.machines, [ex.id]: machineId } } : {}),
            });
            setPickingFor(null);
          }}
        />
      )}
      {machineSlot && machineExercise && (
        <MachineSheet
          ex={machineExercise}
          machineId={machineSlot.machines?.[machineExercise.id] ?? defaultMachine(machineExercise)}
          onClose={() => setMachineFor(null)}
          onPick={(machineId) => {
            const { [machineExercise.id]: _before, ...others } = machineSlot.machines ?? {};
            updateSlot(machineSlot.id, { machines: machineId ? { ...others, [machineExercise.id]: machineId } : others });
            setMachineFor(null);
          }}
        />
      )}
    </Screen>
  );
}
