// The chain of stretching days: the last seven days as one band, with today as
// its open end.

import type { ComponentChildren } from 'preact';
import { push } from '../../state/nav';
import { stretchChain, startStretching } from '../../state/stretch';
import { IconCheck, IconPlay } from '../icons';

export function Band(props: { children?: ComponentChildren }) {
  const { week, doneToday } = stretchChain.value;
  const linked = (i: number) => week[i] !== undefined && week[i].state !== 'none';
  return (
    <div class="chain">
      {week.map((d, i) => {
        const today = i === week.length - 1;
        return (
          <div key={d.date.getTime()} class="day">
            <div class={`link ${d.state} ${linked(i - 1) ? '' : 'first'} ${linked(i + 1) ? '' : 'last'}`} style={{ '--from': `${22 + i * 13}%`, '--to': `${Math.min(100, 35 + i * 13)}%` }}>
              {d.state === 'done' ? <IconCheck size={today ? 22 : 18} stroke-width={3} /> : d.state === 'free' ? <i /> : null}
              {today && !doneToday && props.children}
            </div>
            <span class={today ? 'today' : ''}>{today ? 'Today' : d.date.toLocaleString('en', { weekday: 'narrow' })}</span>
          </div>
        );
      })}
    </div>
  );
}

export const daysInARow = (count: number) => (count === 1 ? 'day in a row' : 'days in a row');

/** The daily stretch on Home: today's missing link is the start button. Once done, the card opens the list of stretches. */
export function StretchCard(props: { minutes: number }) {
  const { count, doneToday } = stretchChain.value;
  const content = (
    <>
      <div class="top">
        {count > 0 ? (
          <span>
            <b class="num">{count}</b> {daysInARow(count)}
          </span>
        ) : (
          <span>Daily stretch</span>
        )}
        <span class="small muted">{doneToday ? 'Done for today' : count > 0 ? 'Daily stretch' : `${props.minutes} min`}</span>
      </div>
      <Band>
        <span class="play">
          <IconPlay size={22} />
        </span>
      </Band>
    </>
  );
  if (doneToday) {
    return (
      <button class="stretch-card done" onClick={() => push({ kind: 'stretchEditor' })} aria-label="Done for today, show the stretches">
        {content}
      </button>
    );
  }
  return (
    <button class="stretch-card" onClick={startStretching} aria-label={`Start the daily stretch, ${props.minutes} minutes`}>
      {content}
    </button>
  );
}
