// Routine editor: name, and one row per place in the routine with its exercise,
// alternatives and rest time. A tap on a row opens what can be changed there.
// Rows are dragged to reorder and swiped left to remove. Changes save as they
// are made.

import { useState } from 'preact/hooks';
import { newId } from '../../core/ids';
import { fmtClock } from '../../core/format';
import { moved } from '../../core/order';
import { canSplit, machineOf } from '../../core/machines';
import { withExercise, withoutExercise } from '../../core/slots';
import type { Exercise, Slot, Template } from '../../core/types';
import { defaultMachine } from '../../state/machines';
import { pop } from '../../state/nav';
import { deleteTemplate, exercisesById, saveTemplate, settings, templates } from '../../state/store';
import { BodyIcon } from '../BodyIcon';
import { ConfirmButton, Header, RestStepper, Screen, Sheet } from '../components';
import { DragList } from '../DragList';
import { ExercisePicker } from '../ExercisePicker';
import { IconChevron, IconClose, IconDown, IconGrip, IconPlus } from '../icons';
import { MachineSheet } from '../MachineSheet';
import { SwipeRow } from '../SwipeRow';

const exercisesOf = (slot: Slot) => slot.exerciseIds.map((id) => exercisesById.value.get(id)).filter((ex): ex is Exercise => !!ex);

export function TemplateEditor(props: { id: string }) {
  const t = templates.value.find((x) => x.id === props.id);
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  if (!t) return <Header back title="Routine" />;

  const save = (change: Partial<Template>) => saveTemplate({ ...t, ...change });
  const saveSlots = (change: (slots: Slot[]) => Slot[]) => {
    // The stored one, because adding a machine can just have changed other slots.
    const latest = templates.value.find((x) => x.id === t.id) ?? t;
    saveTemplate({ ...latest, slots: change(latest.slots) });
  };
  const removeSlot = (slotId: string) => saveSlots((slots) => slots.filter((s) => s.id !== slotId));

  const open = t.slots.find((s) => s.id === openId);
  return (
    <Screen back title={t.name}>
      <div class="field">
        <label>Name</label>
        <input class="text-input" value={t.name} onChange={(e) => save({ name: (e.target as HTMLInputElement).value.trim() || t.name })} />
      </div>
      <div class="section-label">Exercises</div>
      <DragList
        items={t.slots}
        keyOf={(s) => s.id}
        onReorder={(from, to) => saveSlots((slots) => moved(slots, from, to))}
        handleIcon={<IconGrip size={20} />}
        render={(slot, handle, dragging) => {
          const [first, second, ...more] = exercisesOf(slot);
          return (
            <SwipeRow label={`Remove ${first?.name ?? 'the empty place'}`} onRemove={() => removeSlot(slot.id)}>
              <div class={`slot-card routine-row ${dragging ? 'dragging' : ''}`}>
                <button onClick={() => setOpenId(slot.id)}>
                  {first && <BodyIcon primary={first.primary} secondary={first.secondary} />}
                  <span class="grow">
                    <div class={`name ${first ? '' : 'muted'}`}>{first?.name ?? 'No exercise yet'}</div>
                    {second && (
                      <div class="others small muted">
                        <span>or {second.name}</span>
                        {more.length > 0 && <b>+{more.length}</b>}
                      </div>
                    )}
                  </span>
                  <span class="num small muted" aria-label="Rest">
                    {fmtClock(slot.restSec ?? settings.value.defaultRestSec)}
                  </span>
                </button>
                {handle}
              </div>
            </SwipeRow>
          );
        }}
      />
      <div class="pad" style={{ marginTop: 16 }}>
        <button class="btn block" onClick={() => setAdding(true)}>
          <IconPlus size={18} /> Add exercise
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
        <div class="small muted">Deleting a routine keeps every finished workout in your profile.</div>
      </div>
      {adding && (
        <ExercisePicker
          title="Add exercise"
          onClose={() => setAdding(false)}
          onPick={(ex, machineId) => {
            saveSlots((slots) => [...slots, withExercise({ id: newId(), exerciseIds: [] }, ex.id, machineId)]);
            setAdding(false);
          }}
        />
      )}
      {open && (
        <SlotSheet
          key={open.id}
          slot={open}
          onChange={(change) => saveSlots((slots) => slots.map((s) => (s.id === open.id ? change(s) : s)))}
          onRemove={() => {
            removeSlot(open.id);
            setOpenId(null);
          }}
          onClose={() => setOpenId(null)}
        />
      )}
    </Screen>
  );
}

/** Everything about one place: rest time, the exercises to choose from and their machines. */
function SlotSheet(props: { slot: Slot; onChange: (change: (slot: Slot) => Slot) => void; onRemove: () => void; onClose: () => void }) {
  const { slot, onChange } = props;
  const [view, setView] = useState<'all' | 'rest' | 'add' | { machineOf: Exercise }>('all');
  const back = () => setView('all');
  const list = exercisesOf(slot);
  const defaultRest = settings.value.defaultRestSec;
  const rest = slot.restSec ?? defaultRest;

  if (view === 'rest') {
    return (
      <Sheet title="Rest between sets" onClose={back}>
        <div class="pad stack">
          <RestStepper value={rest} min={0} onChange={(v) => onChange((s) => ({ ...s, restSec: v }))} />
          {slot.restSec !== undefined && (
            <button class="btn block" onClick={() => onChange((s) => ({ ...s, restSec: undefined }))}>
              Use the default ({fmtClock(defaultRest)})
            </button>
          )}
          <button class="btn primary block" onClick={back}>
            Done
          </button>
        </div>
      </Sheet>
    );
  }
  if (view === 'add') {
    return (
      <ExercisePicker
        title={list.length ? 'Add alternative' : 'Add exercise'}
        exclude={slot.exerciseIds}
        onClose={back}
        onPick={(ex, machineId) => {
          onChange((s) => withExercise(s, ex.id, machineId));
          back();
        }}
      />
    );
  }
  if (view !== 'all') {
    const ex = exercisesById.value.get(view.machineOf.id) ?? view.machineOf;
    return (
      <MachineSheet
        ex={ex}
        machineId={slot.machines?.[ex.id] ?? defaultMachine(ex)}
        onClose={back}
        onPick={(machineId) => {
          onChange((s) => {
            const { [ex.id]: _before, ...others } = s.machines ?? {};
            return { ...s, machines: machineId ? { ...others, [ex.id]: machineId } : others };
          });
          back();
        }}
      />
    );
  }
  return (
    <Sheet title={list[0]?.name ?? 'No exercise yet'} onClose={props.onClose}>
      <button class="list-row" onClick={() => setView('rest')}>
        <span class="grow">Rest between sets</span>
        <span class="num muted">{fmtClock(rest)}</span>
        <IconChevron class="chev" />
      </button>
      {list.length > 0 && <div class="section-label">{list.length > 1 ? 'Pick one in the workout' : 'Exercise'}</div>}
      {list.map((ex) => {
        const text = (
          <>
            <BodyIcon primary={ex.primary} secondary={ex.secondary} />
            <span class="grow">
              <div class="name">{ex.name}</div>
              {canSplit(ex) && (
                <div class="details small muted">
                  {machineOf(ex, slot.machines?.[ex.id] ?? defaultMachine(ex))?.name ?? 'Choose machine'}
                  <IconDown size={14} />
                </div>
              )}
            </span>
          </>
        );
        return (
          <div key={ex.id} class="list-row choice">
            {canSplit(ex) ? (
              <button class="main" onClick={() => setView({ machineOf: ex })}>
                {text}
              </button>
            ) : (
              <div class="main">{text}</div>
            )}
            {list.length > 1 && (
              <button class="danger" aria-label={`Remove ${ex.name}`} onClick={() => onChange((s) => withoutExercise(s, ex.id))}>
                <IconClose size={18} />
              </button>
            )}
          </div>
        );
      })}
      <div class="pad stack" style={{ marginTop: 16 }}>
        <button class="btn block" onClick={() => setView('add')}>
          <IconPlus size={18} /> {list.length ? 'Add alternative' : 'Add exercise'}
        </button>
        <button class="btn danger block" onClick={props.onRemove}>
          Remove from routine
        </button>
      </div>
    </Sheet>
  );
}
