// The daily stretch: which stretches, in which order and how long. Built like
// the routine editor: drag to reorder, swipe left to remove, tap to change.

import { useState } from 'preact/hooks';
import { moved } from '../../core/order';
import { STRETCHES, stretchById, totalSec } from '../../core/stretching';
import { stretching, updateStretching } from '../../state/stretch';
import { Screen, Sheet, Stepper } from '../components';
import { DragList } from '../DragList';
import { IconChevron, IconGrip, IconPlus } from '../icons';
import { StretchPicture } from '../stretch/StretchPicture';
import { SwipeRow } from '../SwipeRow';

const NEW_SEC = 45;

export function StretchEditor() {
  const { items, pauseSec } = stretching.value;
  const [view, setView] = useState<'list' | 'pause' | 'add' | { id: string }>('list');
  const close = () => setView('list');
  const known = items.filter((i) => stretchById.has(i.id));
  const missing = STRETCHES.filter((s) => !items.some((i) => i.id === s.id));
  const remove = (id: string) => updateStretching({ items: known.filter((i) => i.id !== id) });
  const open = typeof view === 'object' ? known.find((i) => i.id === view.id) : undefined;

  return (
    <Screen back title="Daily stretch">
      <button class="list-row" onClick={() => setView('pause')}>
        <span class="grow">Pause between stretches</span>
        <span class="num muted">{pauseSec} s</span>
        <IconChevron class="chev" />
      </button>
      <div class="section-head">
        <div class="section-label">Stretches</div>
        <span class="small muted num pad">{Math.round(totalSec(stretching.value) / 60)} min</span>
      </div>
      <DragList
        items={known}
        keyOf={(i) => i.id}
        onReorder={(from, to) => updateStretching({ items: moved(known, from, to) })}
        handleIcon={<IconGrip size={20} />}
        render={(item, handle, dragging) => {
          const s = stretchById.get(item.id)!;
          return (
            <SwipeRow label={`Remove ${s.name}`} onRemove={() => remove(item.id)}>
              <div class={`slot-card routine-row ${dragging ? 'dragging' : ''}`}>
                <button onClick={() => setView({ id: item.id })}>
                  <StretchPicture id={item.id} class="thumb" />
                  <span class="grow">
                    <div class="name">{s.name}</div>
                    <div class="small muted num">
                      {item.sec} s{s.twoSided ? ' each side' : ''}
                    </div>
                  </span>
                </button>
                {handle}
              </div>
            </SwipeRow>
          );
        }}
      />
      {known.length === 0 && <div class="empty small">Add the first stretch.</div>}
      {missing.length > 0 && (
        <div class="pad" style={{ marginTop: 16 }}>
          <button class="btn block" onClick={() => setView('add')}>
            <IconPlus size={18} /> Add stretch
          </button>
        </div>
      )}
      {view === 'pause' && (
        <Sheet title="Pause between stretches" onClose={close}>
          <div class="pad stack">
            <Stepper value={pauseSec} step={5} min={5} max={60} unit="s" decimals={false} onChange={(v) => updateStretching({ pauseSec: v })} />
            <button class="btn primary block" onClick={close}>
              Done
            </button>
          </div>
        </Sheet>
      )}
      {view === 'add' && (
        <Sheet title="Add stretch" onClose={close}>
          {missing.map((s) => (
            <button
              key={s.id}
              class="list-row"
              onClick={() => {
                updateStretching({ items: [...known, { id: s.id, sec: NEW_SEC }] });
                close();
              }}
            >
              <StretchPicture id={s.id} class="thumb" />
              <span class="grow name">{s.name}</span>
            </button>
          ))}
        </Sheet>
      )}
      {open && (
        <Sheet title={stretchById.get(open.id)!.name} onClose={close}>
          <div class="pad stack">
            <StretchPicture id={open.id} class="large" />
            <div class="small muted" style={{ textAlign: 'center' }}>
              {stretchById.get(open.id)!.twoSided ? 'Hold on each side' : 'Hold'}
            </div>
            <Stepper value={open.sec} step={5} min={10} max={300} unit="s" decimals={false} onChange={(sec) => updateStretching({ items: known.map((i) => (i.id === open.id ? { ...i, sec } : i)) })} />
            <button class="btn primary block" onClick={close}>
              Done
            </button>
            <button
              class="btn danger block"
              onClick={() => {
                remove(open.id);
                close();
              }}
            >
              Remove from routine
            </button>
          </div>
        </Sheet>
      )}
    </Screen>
  );
}
