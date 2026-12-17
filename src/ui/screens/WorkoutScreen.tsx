// Workout: start a workout from a routine or an empty one, start the daily
// stretch, edit the routines and the exercise library. A routine is what the code calls a template: what a
// workout is started from. "Workout" is kept for one session.
// No automatic "next workout" suggestion, on purpose.

import { useState } from 'preact/hooks';
import { clock } from '../../core/clock';
import { fmtAgo } from '../../core/format';
import { newId } from '../../core/ids';
import { totalSec } from '../../core/stretching';
import { reordered } from '../../core/order';
import { MUSCLES, MUSCLE_LABELS, type Template } from '../../core/types';
import { openWorkout, push } from '../../state/nav';
import { activeWorkout, exercises, finishedWorkouts, nowMin, saveTemplate, sortedTemplates } from '../../state/store';
import { startStretching, stretching } from '../../state/stretch';
import { startWorkout } from '../../state/workout';
import { BodyIcon } from '../BodyIcon';
import { Screen, Segmented, Sheet } from '../components';
import { DragList } from '../DragList';
import { IconChevron, IconDots, IconEdit, IconGrip, IconPlus } from '../icons';

type Mode = 'routines' | 'exercises';
let lastMode: Mode = 'routines';

export function WorkoutScreen() {
  const [mode, setMode] = useState<Mode>(lastMode);
  const change = (m: Mode) => {
    lastMode = m;
    setMode(m);
  };
  return (
    <Screen root title="Workout">
      <Segmented
        value={mode}
        onChange={change}
        options={[
          { value: 'routines', label: 'Routines' },
          { value: 'exercises', label: 'Exercises' },
        ]}
      />
      {mode === 'routines' ? <RoutineList /> : <Library />}
    </Screen>
  );
}

function RoutineList() {
  const [menuFor, setMenuFor] = useState<Template | null>(null);
  const [ordering, setOrdering] = useState(false);
  const list = sortedTemplates.value;
  const now = new Date(nowMin.value);
  const running = activeWorkout.value;
  const stretches = stretching.value.items.length;
  const lastDone = new Map<string, string>();
  for (const w of finishedWorkouts.value) if (w.templateId && !lastDone.has(w.templateId)) lastDone.set(w.templateId, w.startedAt);

  const start = (t?: Template) => {
    // One workout at a time: a running workout is reopened instead of replaced.
    if (!activeWorkout.value) startWorkout(t);
    openWorkout();
  };
  const edit = (t: Template) => push({ kind: 'templateEditor', id: t.id });
  const create = () => {
    const t = { id: newId(), name: 'New routine', slots: [], order: list.length ? Math.max(...list.map((x) => x.order)) + 1 : 0, createdAt: clock.nowIso() };
    saveTemplate(t);
    edit(t);
  };

  if (ordering) {
    return (
      <div style={{ marginTop: 8 }}>
        <DragList
          items={list}
          keyOf={(t) => t.id}
          onReorder={(from, to) => reordered(list, from, to).forEach(saveTemplate)}
          handleIcon={<IconGrip size={20} />}
          render={(t, handle, dragging) => (
            <div class={`slot-card ${dragging ? 'dragging' : ''}`}>
              {handle}
              <span class="body open">{t.name}</span>
            </div>
          )}
        />
        <div class="pad" style={{ marginTop: 16 }}>
          <button class="btn primary block" onClick={() => setOrdering(false)}>
            Done
          </button>
        </div>
      </div>
    );
  }
  return (
    <div>
      <div class="pad" style={{ marginTop: 8 }}>
        {/* A running workout is reopened from the bar above the tabs. */}
        <button class="btn block" onClick={() => start()} disabled={!!running}>
          <IconPlus size={18} /> Empty workout
        </button>
      </div>
      <div class="section-head">
        <div class="section-label">Routines</div>
        {/* Adding stays on top, in reach however long the list gets. */}
        <button class="accent" onClick={create}>
          <IconPlus size={16} /> New routine
        </button>
      </div>
      <div class="list">
        {list.map((t) => {
          const last = lastDone.get(t.id);
          const on = running?.templateId === t.id;
          return (
            <div key={t.id} class="routine">
              <button class="main" onClick={() => edit(t)} aria-label={`Edit ${t.name}`}>
                <div class="name">{t.name}</div>
                <div class="small muted">
                  {on ? <span class="accent">Running now</span> : `${t.slots.length} ${t.slots.length === 1 ? 'exercise' : 'exercises'} · ${last ? fmtAgo(last, now) : 'not done yet'}`}
                </div>
              </button>
              <button class="btn" onClick={() => start(t)} disabled={!!running && !on} aria-label={`${on ? 'Open' : 'Start'} ${t.name}`}>
                {on ? 'Open' : 'Start'}
              </button>
              <button class="icon-btn muted" onClick={() => setMenuFor(t)} aria-label={`Options for ${t.name}`}>
                <IconDots size={20} />
              </button>
            </div>
          );
        })}
      </div>
      {list.length === 0 && <div class="empty small">No routines yet. A routine is a list of exercises in the order you do them.</div>}
      <div class="section-head" style={{ marginTop: 28 }}>
        <div class="section-label">Stretching</div>
        <button class="accent" onClick={() => push({ kind: 'stretchEditor' })}>
          All stretches
        </button>
      </div>
      <div class="list">
        <div class="routine">
          <button class="main" onClick={() => push({ kind: 'stretchEditor' })} aria-label="Edit the daily stretch">
            <div class="name">Daily stretch</div>
            <div class="small muted">
              {stretches} {stretches === 1 ? 'stretch' : 'stretches'} · {Math.round(totalSec(stretching.value) / 60)} min
            </div>
          </button>
          <button class="btn" onClick={startStretching} disabled={stretches === 0} aria-label="Start the daily stretch">
            Start
          </button>
          <button class="icon-btn muted" onClick={() => push({ kind: 'stretchEditor' })} aria-label="Edit the daily stretch">
            <IconDots size={20} />
          </button>
        </div>
      </div>
      {menuFor && (
        <Sheet title={menuFor.name} onClose={() => setMenuFor(null)}>
          <button class="list-row" onClick={() => edit(menuFor)}>
            <IconEdit size={20} />
            <span class="grow">Edit routine</span>
          </button>
          {list.length > 1 && (
            <button
              class="list-row"
              onClick={() => {
                setMenuFor(null);
                setOrdering(true);
              }}
            >
              <IconGrip size={20} />
              <span class="grow">Change the order</span>
            </button>
          )}
        </Sheet>
      )}
    </div>
  );
}

function Library() {
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const list = exercises.value.filter((e) => !needle || e.name.toLowerCase().includes(needle)).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div>
      <div class="pad" style={{ marginTop: 8 }}>
        <button class="btn block" onClick={() => push({ kind: 'exerciseEditor' })}>
          <IconPlus size={18} /> New exercise
        </button>
      </div>
      <input class="text-input search" placeholder="Search" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} />
      {MUSCLES.map((m) => {
        const items = list.filter((e) => e.primary === m);
        if (!items.length) return null;
        return (
          <div key={m}>
            <div class="section-label">{MUSCLE_LABELS[m]}</div>
            <div class="list">
              {items.map((ex) => (
                <button key={ex.id} class="list-row" onClick={() => push({ kind: 'exerciseDetail', id: ex.id })}>
                  <BodyIcon primary={ex.primary} secondary={ex.secondary} size={40} />
                  <div class="grow">
                    <div class="name">{ex.name}</div>
                    {ex.anchor && <div class="sub">Anchor</div>}
                  </div>
                  <IconChevron class="chev" />
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
