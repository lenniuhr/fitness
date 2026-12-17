// The list of machines of an exercise: pick one, or add a new one by name. It
// is used in the running workout, in finished workouts and in the routine editor, so a
// machine can be added wherever it is first needed. A new machine also asks
// about the sets that name none yet, so they find their machine over time.

import { useEffect, useRef, useState } from 'preact/hooks';
import { clock } from '../core/clock';
import { fmtAgo } from '../core/format';
import { isOn, machineOf } from '../core/machines';
import { sessionsOf } from '../core/suggest';
import type { Exercise } from '../core/types';
import { addMachineTo, machineChoices, moveOpenSets, openWorkouts } from '../state/machines';
import { workouts } from '../state/store';
import { Sheet } from './components';
import { IconCheck, IconPlus } from './icons';

interface Props {
  ex: Exercise;
  machineId?: string;
  /** False while nothing is picked yet, so no machine is ticked. */
  chosen?: boolean;
  /** The workout being changed: its own sets go along with the choice, so they need no question. */
  workoutId?: string;
  /** Picks the machine the open sets move to, so they are no choice themselves. */
  forOpenSets?: boolean;
  /** Without an id, the open sets were picked. */
  onPick: (machineId?: string) => void;
  onClose: () => void;
}

export function MachineSheet(props: Props) {
  const { ex } = props;
  // Without machines there is nothing to pick from yet.
  const [adding, setAdding] = useState(!ex.machines?.length);
  const current = machineOf(ex, props.machineId)?.id;
  const now = clock.now();

  if (adding) return <NewMachine {...props} />;
  return (
    <Sheet title="Which machine?" onClose={props.onClose}>
      <div class="pad small muted">{ex.name}</div>
      {(props.forOpenSets ? (ex.machines ?? []) : machineChoices(ex)).map((m: { id?: string; name: string }) => {
        const last = sessionsOf(workouts.value, ex.id, now.toISOString(), undefined, isOn(ex, m.id))[0];
        const on = props.chosen !== false && !props.forOpenSets && m.id === current;
        return (
          <button key={m.id ?? ''} class="list-row" onClick={() => props.onPick(m.id)} aria-pressed={on}>
            <span class="grow">
              <div class="name">{m.name}</div>
              <div class="small muted">{last ? `Last done ${fmtAgo(last.at, now)}` : 'Not done yet'}</div>
            </span>
            {on && (
              <span class="accent">
                <IconCheck size={22} />
              </span>
            )}
          </button>
        );
      })}
      <button class="list-row muted" onClick={() => setAdding(true)}>
        <IconPlus size={20} />
        <span class="grow">Another machine</span>
      </button>
    </Sheet>
  );
}

/** Asks for the name, and then whether the open sets were done on this machine too. */
export function NewMachine(props: Pick<Props, 'ex' | 'workoutId' | 'forOpenSets' | 'onPick' | 'onClose'>) {
  const { ex } = props;
  // The brand may stand in the details of an older version.
  const [name, setName] = useState(ex.machines?.length ? '' : (ex.note ?? ''));
  const [asking, setAsking] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const open = props.forOpenSets ? 0 : openWorkouts(ex, props.workoutId);

  useEffect(() => field.current?.focus(), []);

  const add = (usual: boolean) => {
    const id = addMachineTo(ex, name);
    if (usual) moveOpenSets(ex.id, id);
    props.onPick(id);
  };

  if (asking) {
    return (
      <Sheet title={`Is ${name.trim()} your usual machine?`} onClose={props.onClose}>
        <div class="pad stack" style={{ paddingTop: 4 }}>
          <div class="muted">
            {open === 1 ? '1 earlier workout has' : `${open} earlier workouts have`} no machine for this exercise yet. With Yes, {open === 1 ? 'it moves' : 'they move'} to {name.trim()}.
          </div>
          <button class="btn primary block" onClick={() => add(true)}>
            Yes, move {open === 1 ? 'it' : 'them'}
          </button>
          <button class="btn block" onClick={() => add(false)}>
            No, another one
          </button>
        </div>
      </Sheet>
    );
  }
  return (
    <Sheet title="New machine" onClose={props.onClose}>
      <form
        class="pad stack"
        style={{ paddingTop: 4 }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          if (open) setAsking(true);
          else add(false);
        }}
      >
        <div class="small muted">{ex.name}</div>
        <input ref={field} class="text-input" aria-label="Name of the machine" value={name} placeholder="Brand or gym" onInput={(e) => setName((e.target as HTMLInputElement).value)} />
        <button class="btn primary block" type="submit" disabled={!name.trim()}>
          Add machine
        </button>
      </form>
    </Sheet>
  );
}
