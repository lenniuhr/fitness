// Plan: the routines (slots, pools, rest times), in the order Train shows them,
// and the exercise library with its add form. A routine is what the code calls a
// template: what a workout is started from. "Workout" is kept for one finished session.

import { useState } from 'preact/hooks';
import { clock } from '../../core/clock';
import { newId } from '../../core/ids';
import { reordered } from '../../core/order';
import { MUSCLES, MUSCLE_LABELS } from '../../core/types';
import { push } from '../../state/nav';
import { exercises, saveTemplate, sortedTemplates } from '../../state/store';
import { BodyIcon } from '../BodyIcon';
import { Screen, Segmented } from '../components';
import { DragList } from '../DragList';
import { IconChevron, IconGrip, IconPlus } from '../icons';

type Mode = 'workouts' | 'exercises';
let lastMode: Mode = 'workouts';

export function PlanScreen() {
  const [mode, setMode] = useState<Mode>(lastMode);
  const change = (m: Mode) => {
    lastMode = m;
    setMode(m);
  };
  return (
    <Screen title="Plan">
      <Segmented
        value={mode}
        onChange={change}
        options={[
          { value: 'workouts', label: 'Routines' },
          { value: 'exercises', label: 'Exercises' },
        ]}
      />
      {mode === 'workouts' ? <TemplateList /> : <Library />}
    </Screen>
  );
}

function TemplateList() {
  const list = sortedTemplates.value;
  const create = () => {
    const t = { id: newId(), name: 'New routine', slots: [], order: list.length ? Math.max(...list.map((x) => x.order)) + 1 : 0, createdAt: clock.nowIso() };
    saveTemplate(t);
    push({ kind: 'templateEditor', id: t.id });
  };
  return (
    <div>
      {/* Adding comes first, so it stays in reach however long the list gets. */}
      <div class="pad" style={{ marginTop: 8 }}>
        <button class="btn block" onClick={create}>
          <IconPlus size={18} /> New routine
        </button>
      </div>
      <div class="list" style={{ marginTop: 8 }}>
        <DragList
          items={list}
          keyOf={(t) => t.id}
          onReorder={(from, to) => reordered(list, from, to).forEach(saveTemplate)}
          handleIcon={<IconGrip size={20} />}
          render={(t, handle, dragging) => (
            <div class={`slot-card ${dragging ? 'dragging' : ''}`}>
              {handle}
              <button class="body open" onClick={() => push({ kind: 'templateEditor', id: t.id })}>
                <span class="name">{t.name}</span>
                <IconChevron class="chev" />
              </button>
            </div>
          )}
        />
      </div>
      {list.length === 0 && <div class="empty small">No routines yet. A routine is an ordered list of slots, each with a pool of exercises.</div>}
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
