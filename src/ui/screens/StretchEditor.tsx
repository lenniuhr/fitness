// The daily stretch: which stretches, in which order and how long. Built like
// the routine editor: drag to reorder, swipe left to remove, tap to change.
// The stretches outside the routine are listed below it, so all can be looked at.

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
  const [view, setView] = useState<'list' | 'pause' | { id: string }>('list');
  const close = () => setView('list');
  const known = items.filter((i) => stretchById.has(i.id));
  const others = STRETCHES.filter((s) => !items.some((i) => i.id === s.id));
  const remove = (id: string) => updateStretching({ items: known.filter((i) => i.id !== id) });
  const add = (id: string) => updateStretching({ items: [...known, { id, sec: NEW_SEC }] });
  const open = typeof view === 'object' ? stretchById.get(view.id) : undefined;
  const planned = open && known.find((i) => i.id === open.id);

  return (
    <Screen back title="Daily stretch">
      <button class="list-row" onClick={() => setView('pause')}>
        <span class="grow">Pause between stretches</span>
        <span class="num muted">{pauseSec} s</span>
        <IconChevron class="chev" />
      </button>
      <div class="section-head">
        <div class="section-label">In your routine</div>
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
      {known.length === 0 && <div class="empty small">Add the first stretch from the list below.</div>}
      {others.length > 0 && (
        <>
          <div class="section-label" style={{ marginTop: 28 }}>
            More stretches
          </div>
          {others.map((s) => (
            <div key={s.id} class="slot-card routine-row">
              <button onClick={() => setView({ id: s.id })}>
                <StretchPicture id={s.id} class="thumb" />
                <span class="grow">
                  <div class="name">{s.name}</div>
                  <div class="small muted num">
                    {NEW_SEC} s{s.twoSided ? ' each side' : ''}
                  </div>
                </span>
              </button>
              <button class="icon-btn accent" onClick={() => add(s.id)} aria-label={`Add ${s.name}`}>
                <IconPlus size={20} />
              </button>
            </div>
          ))}
        </>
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
      {open && (
        <Sheet title={open.name} onClose={close}>
          <div class="pad stack">
            <StretchPicture id={open.id} class="large" />
            {planned ? (
              <>
                <div class="small muted" style={{ textAlign: 'center' }}>
                  {open.twoSided ? 'Hold on each side' : 'Hold'}
                </div>
                <Stepper value={planned.sec} step={5} min={10} max={300} unit="s" decimals={false} onChange={(sec) => updateStretching({ items: known.map((i) => (i === planned ? { ...i, sec } : i)) })} />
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
              </>
            ) : (
              <button
                class="btn primary block"
                onClick={() => {
                  add(open.id);
                  close();
                }}
              >
                Add to routine
              </button>
            )}
          </div>
        </Sheet>
      )}
    </Screen>
  );
}
