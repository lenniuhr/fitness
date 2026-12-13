// Template editor: name, and per slot the exercise pool, rep range and an
// optional rest time. Changes save as they are made.

import { useState } from 'preact/hooks';
import { newId } from '../../core/ids';
import { fmtClock } from '../../core/format';
import type { Slot, Template } from '../../core/types';
import { pop } from '../../state/nav';
import { deleteTemplate, exercisesById, saveTemplate, settings, sortedTemplates, templates } from '../../state/store';
import { DEFAULT_REP_MAX, DEFAULT_REP_MIN } from '../../state/workout';
import { ConfirmButton, Header, Stepper } from '../components';
import { DragList } from '../DragList';
import { ExercisePicker } from '../ExercisePicker';
import { IconClose, IconGrip, IconPlus, IconUp } from '../icons';

export function TemplateEditor(props: { id: string }) {
  const t = templates.value.find((x) => x.id === props.id);
  const [pickingFor, setPickingFor] = useState<string | null>(null);
  if (!t) return <Header back title="Workout" />;

  const save = (next: Template) => saveTemplate(next);
  const updateSlot = (slotId: string, patch: Partial<Slot>) => save({ ...t, slots: t.slots.map((s) => (s.id === slotId ? { ...s, ...patch } : s)) });
  const addSlot = () => save({ ...t, slots: [...t.slots, { id: newId(), exerciseIds: [], repMin: DEFAULT_REP_MIN, repMax: DEFAULT_REP_MAX }] });
  const moveSlot = (from: number, to: number) => {
    const slots = [...t.slots];
    const [s] = slots.splice(from, 1);
    slots.splice(to, 0, s);
    save({ ...t, slots });
  };
  const moveTemplateUp = () => {
    // Swap the order value with the template above, so the Train cards follow.
    const list = sortedTemplates.value;
    const i = list.findIndex((x) => x.id === t.id);
    if (i <= 0) return;
    const above = list[i - 1];
    saveTemplate({ ...above, order: t.order });
    saveTemplate({ ...t, order: above.order === t.order ? t.order - 1 : above.order });
  };

  const pickingSlot = t.slots.find((s) => s.id === pickingFor);
  return (
    <div>
      <Header back title={t.name} />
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
        render={(slot, handle, dragging) => {
          const i = t.slots.indexOf(slot);
          return (
            <div class={`slot-card ${dragging ? 'dragging' : ''}`} style={{ alignItems: 'flex-start' }}>
              {handle}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div class="row-between">
                  <span class="tiny muted">SLOT {i + 1}</span>
                  <button
                    class="icon-btn danger"
                    style={{ minWidth: 32, height: 32 }}
                    aria-label="Delete slot"
                    onClick={() => save({ ...t, slots: t.slots.filter((s) => s.id !== slot.id) })}
                  >
                    <IconClose size={16} />
                  </button>
                </div>
                <div class="chips" style={{ margin: '4px 0 10px' }}>
                  {slot.exerciseIds.map((id) => (
                    <span key={id} class="chip on">
                      {exercisesById.value.get(id)?.name ?? 'Unknown'}
                      <button class="danger" aria-label="Remove from pool" onClick={() => updateSlot(slot.id, { exerciseIds: slot.exerciseIds.filter((x) => x !== id) })}>
                        <IconClose size={14} />
                      </button>
                    </span>
                  ))}
                  <button class="chip" onClick={() => setPickingFor(slot.id)}>
                    <IconPlus size={14} /> Exercise
                  </button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div>
                    <div class="tiny muted">MIN REPS</div>
                    <Stepper value={slot.repMin} step={1} min={1} max={slot.repMax} decimals={false} format={String} onChange={(v) => updateSlot(slot.id, { repMin: v })} />
                  </div>
                  <div>
                    <div class="tiny muted">MAX REPS</div>
                    <Stepper value={slot.repMax} step={1} min={slot.repMin} max={50} decimals={false} format={String} onChange={(v) => updateSlot(slot.id, { repMax: v })} />
                  </div>
                </div>
                <div style={{ marginTop: 8 }}>
                  <div class="tiny muted">REST {slot.restSec === undefined ? `· DEFAULT ${fmtClock(settings.value.defaultRestSec)}` : ''}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ flex: 1 }}>
                      <Stepper
                        value={slot.restSec ?? settings.value.defaultRestSec}
                        step={15}
                        min={0}
                        max={900}
                        decimals={false}
                        format={fmtClock}
                        onChange={(v) => updateSlot(slot.id, { restSec: v })}
                      />
                    </div>
                    {slot.restSec !== undefined && (
                      <button class="btn small ghost" onClick={() => updateSlot(slot.id, { restSec: undefined })}>
                        Default
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        }}
      />
      <div class="pad" style={{ marginTop: 16 }}>
        <button class="btn ghost block" onClick={addSlot}>
          <IconPlus size={18} /> Add slot
        </button>
      </div>
      <div class="pad stack" style={{ marginTop: 32 }}>
        <button class="btn ghost block" onClick={moveTemplateUp}>
          <IconUp size={18} /> Move up on the home screen
        </button>
        <ConfirmButton
          label="Delete workout"
          confirmLabel="Tap again to delete this workout plan"
          onConfirm={() => {
            deleteTemplate(t.id);
            pop();
          }}
        />
        <div class="small faint">Deleting a plan keeps every finished workout in History.</div>
      </div>
      {pickingSlot && (
        <ExercisePicker
          title={`Add to slot ${t.slots.indexOf(pickingSlot) + 1}`}
          exclude={pickingSlot.exerciseIds}
          onClose={() => setPickingFor(null)}
          onPick={(ex) => {
            updateSlot(pickingSlot.id, { exerciseIds: [...pickingSlot.exerciseIds, ex.id] });
            setPickingFor(null);
          }}
        />
      )}
    </div>
  );
}
