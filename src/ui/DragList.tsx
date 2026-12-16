// Drag to reorder with pointer events. HTML5 drag and drop does not work with
// touch on iOS Safari, so the handle captures the pointer and the list moves
// the neighbours out of the way while dragging; the reorder is committed once
// on release.

import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';

interface DragState {
  from: number;
  to: number;
  dy: number;
  startY: number;
  heights: number[];
  pointerId: number;
}

export function DragList<T>(props: {
  items: T[];
  keyOf: (item: T) => string;
  onReorder: (from: number, to: number) => void;
  render: (item: T, handle: ComponentChildren, dragging: boolean) => ComponentChildren;
  handleIcon: ComponentChildren;
}) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const refs = useRef<(HTMLDivElement | null)[]>([]);

  const targetIndex = (state: DragState, dy: number): number => {
    // Walk from the start index in the drag direction, passing each neighbour
    // once the dragged card's centre crosses that neighbour's centre.
    let to = state.from;
    if (dy > 0) {
      let acc = 0;
      for (let i = state.from + 1; i < state.heights.length; i++) {
        acc += state.heights[i];
        if (dy > acc - state.heights[i] / 2) to = i;
      }
    } else if (dy < 0) {
      let acc = 0;
      for (let i = state.from - 1; i >= 0; i--) {
        acc += state.heights[i];
        if (-dy > acc - state.heights[i] / 2) to = i;
      }
    }
    return to;
  };

  const onDown = (index: number) => (e: PointerEvent) => {
    e.preventDefault();
    // The row may also listen for swipes.
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const heights = refs.current.slice(0, props.items.length).map((el) => el?.getBoundingClientRect().height ?? 0);
    setDrag({ from: index, to: index, dy: 0, startY: e.clientY, heights, pointerId: e.pointerId });
  };
  const onMove = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const dy = e.clientY - drag.startY;
    setDrag({ ...drag, dy, to: targetIndex(drag, dy) });
  };
  const onUp = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const { from, to } = drag;
    setDrag(null);
    if (from !== to) props.onReorder(from, to);
  };

  return (
    <div>
      {props.items.map((item, i) => {
        let offset = 0;
        if (drag) {
          if (i === drag.from) offset = drag.dy;
          else if (drag.from < drag.to && i > drag.from && i <= drag.to) offset = -drag.heights[drag.from];
          else if (drag.from > drag.to && i < drag.from && i >= drag.to) offset = drag.heights[drag.from];
        }
        const dragging = drag?.from === i;
        const handle = (
          <span class="handle" onPointerDown={onDown(i)} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} aria-label="Drag to reorder">
            {props.handleIcon}
          </span>
        );
        return (
          <div
            key={props.keyOf(item)}
            ref={(el) => {
              refs.current[i] = el;
            }}
            style={{
              transform: offset ? `translateY(${offset}px)` : undefined,
              transition: dragging || !drag ? 'none' : 'transform 0.15s ease',
              position: 'relative',
              zIndex: dragging ? 5 : undefined,
            }}
          >
            {props.render(item, handle, dragging)}
          </div>
        );
      })}
    </div>
  );
}
