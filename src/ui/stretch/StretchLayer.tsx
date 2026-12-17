// The running daily stretch as a full-screen layer: the figure, a countdown and
// a sound at every change, because nobody looks at the phone in a forward fold.

import { useEffect, useRef, useState } from 'preact/hooks';
import { fmtClock } from '../../core/format';
import { holdsAt, positionAt } from '../../core/stretching';
import { playTones, unlockAudio } from '../../state/rest';
import { closeStretching, elapsedSec, markStretchedToday, pauseStretching, resumeStretching, skipBack, skipForward, stretchChain, stretchRun, type StretchRun } from '../../state/stretch';
import { Sheet } from '../components';
import { IconClose, IconNext, IconPause, IconPlay, IconPrevious } from '../icons';
import { Band, daysInARow } from './StretchChain';
import { StretchPicture } from './StretchPicture';

const HOLD_BEGINS = [660, 880];
const HOLD_ENDS = [880, 660];
const ALL_DONE = [660, 880, 1109];

export function StretchLayer() {
  const run = stretchRun.value;
  return run && <Running run={run} />;
}

function Running({ run }: { run: StretchRun }) {
  const [, tick] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const running = run.sinceMs !== null;
  const at = positionAt(run.steps, elapsedSec(run));
  const index = at?.index ?? run.steps.length;

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => tick((n) => n + 1), 100);
    return () => clearInterval(t);
  }, [running]);

  // A hidden app stands still on the iPhone, so time spent elsewhere is no stretching.
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && pauseStretching();
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  const before = useRef(index);
  useEffect(() => {
    if (before.current !== index) {
      before.current = index;
      if (index === run.steps.length) {
        playTones(ALL_DONE);
        markStretchedToday();
      } else playTones(run.steps[index].hold ? HOLD_BEGINS : HOLD_ENDS);
    }
  }, [index]);

  if (!at) return <Finished />;

  const step = run.steps[index];
  const left = run.steps.slice(index + 1).reduce((sum, s) => sum + s.sec, at.left);
  const holds = run.steps.filter((s) => s.hold).length;
  const done = holdsAt(run.steps, index);
  const close = () => {
    if (done === 0) return closeStretching();
    pauseStretching();
    setLeaving(true);
  };

  return (
    <div class="overlay stretch-run" role="dialog" aria-label="Daily stretch">
      <div class="bars">
        {Array.from({ length: holds }, (_, i) => (
          <i key={i}>
            <i style={{ width: i < done ? '100%' : i === done && step.hold ? `${100 - (at.left / step.sec) * 100}%` : 0 }} />
          </i>
        ))}
      </div>
      <div class="row-between">
        <button class="icon-btn" onClick={close} aria-label="Stop stretching">
          <IconClose />
        </button>
        <span class="small muted num">{fmtClock(Math.ceil(left))} left</span>
      </div>
      <div class="figure">
        <StretchPicture id={step.stretch.id} mirrored={step.side === 'left'} />
      </div>
      <div class="text">
        <div class="small muted">{step.hold ? 'Hold' : index === 0 ? 'Get ready' : 'Pause, next'}</div>
        <div class="name">{step.stretch.name}</div>
        <div class="accent">{step.side === 'left' ? 'Left side' : step.side === 'right' ? 'Right side' : ''}</div>
      </div>
      <div class={`ring ${step.hold ? '' : 'pause'}`}>
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r="92" />
          <circle class="left" cx="100" cy="100" r="92" pathLength={1} stroke-dasharray={`${at.left / step.sec} 1`} />
        </svg>
        <span class="num" role="timer">
          {Math.ceil(at.left)}
        </span>
      </div>
      <div class="controls">
        <button class="icon-btn muted" onClick={skipBack} aria-label="Back">
          <IconPrevious size={28} />
        </button>
        <button
          class="main"
          onClick={() => {
            unlockAudio();
            if (running) pauseStretching();
            else resumeStretching();
          }}
          aria-label={running ? 'Pause' : 'Go on'}
        >
          {running ? <IconPause size={30} /> : <IconPlay size={30} />}
        </button>
        <button class="icon-btn muted" onClick={skipForward} aria-label="Skip">
          <IconNext size={28} />
        </button>
      </div>
      {leaving && (
        <Sheet title="Stop stretching?" onClose={() => setLeaving(false)}>
          <div class="pad stack">
            <div class="muted">Today only counts when you finish the routine.</div>
            <button
              class="btn primary block"
              onClick={() => {
                setLeaving(false);
                resumeStretching();
              }}
            >
              Keep stretching
            </button>
            <button class="btn danger block" onClick={closeStretching}>
              Stop
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

function Finished() {
  const { count } = stretchChain.value;
  return (
    <div class="overlay stretch-run finished" role="dialog" aria-label="Daily stretch finished">
      <div class="count num">{count}</div>
      <div class="name">{daysInARow(count)}</div>
      <div class="band">
        <Band />
      </div>
      <button class="btn primary block" onClick={closeStretching}>
        Done
      </button>
    </div>
  );
}
