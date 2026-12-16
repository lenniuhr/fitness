// A row that slides left to uncover a red "Remove" button.
// WHY a button and not removing on the swipe itself: a set holds numbers that
// cannot be brought back, so removing one always takes two deliberate moves.
// Vertical scrolling stays with the browser (touch-action: pan-y in the CSS).

import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { isSwipe, REVEAL, settle, slide } from './swipe';

/** Shuts the row that is open right now: only one button shows at a time. */
let shutOpenRow: (() => void) | null = null;

interface Touch {
  id: number;
  x: number;
  y: number;
  start: number;
  swiping: boolean;
}

export function SwipeRow(props: { label: string; onRemove: () => void; children: ComponentChildren }) {
  const [x, setX] = useState(0);
  const [moving, setMoving] = useState(false);
  const touch = useRef<Touch | null>(null);
  // A swipe ends with a click on whatever is under the finger; that one is dropped.
  const dropClick = useRef(false);
  const shut = useRef(() => setX(0)).current;

  useEffect(
    () => () => {
      if (shutOpenRow === shut) shutOpenRow = null;
    },
    [],
  );

  const rest = (to: number) => {
    setMoving(false);
    setX(to);
    if (to < 0) {
      if (shutOpenRow !== shut) shutOpenRow?.();
      shutOpenRow = shut;
    } else if (shutOpenRow === shut) shutOpenRow = null;
  };

  const onDown = (e: PointerEvent) => {
    dropClick.current = false;
    if (shutOpenRow && shutOpenRow !== shut) {
      shutOpenRow();
      shutOpenRow = null;
    }
    if (e.button === 0) touch.current = { id: e.pointerId, x: e.clientX, y: e.clientY, start: x, swiping: false };
  };
  const onMove = (e: PointerEvent) => {
    const t = touch.current;
    if (!t || t.id !== e.pointerId) return;
    const dx = e.clientX - t.x;
    if (!t.swiping) {
      if (!isSwipe(dx, e.clientY - t.y)) return;
      t.swiping = true;
      dropClick.current = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      (document.activeElement as HTMLElement | null)?.blur();
      setMoving(true);
    }
    setX(slide(t.start, dx));
  };
  const onUp = (e: PointerEvent) => {
    const t = touch.current;
    if (!t || t.id !== e.pointerId) return;
    touch.current = null;
    if (t.swiping) rest(settle(slide(t.start, e.clientX - t.x)));
  };
  const onCancel = () => {
    const t = touch.current;
    touch.current = null;
    if (t?.swiping) rest(t.start);
  };
  const onClick = (e: MouseEvent) => {
    if (!dropClick.current && x === 0) return;
    e.preventDefault();
    e.stopPropagation();
    // A tap on an open row only shuts it.
    if (!dropClick.current) rest(0);
    dropClick.current = false;
  };

  return (
    <div class="swipe-row">
      <button class="swipe-remove" style={{ width: REVEAL }} aria-label={props.label} onFocus={() => rest(-REVEAL)} onClick={props.onRemove}>
        Remove
      </button>
      <div
        class={`swipe-body ${moving ? 'moving' : ''}`}
        style={{ transform: x ? `translateX(${x}px)` : undefined }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
        onClickCapture={onClick}
        // A focused number is selected text, which a mouse would drag into the next field.
        onDragStart={(e) => e.preventDefault()}
      >
        {props.children}
      </div>
    </div>
  );
}
