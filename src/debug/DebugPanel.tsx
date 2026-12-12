// Debug panel behind ?debug=1 (spec "Debug panel"): move time, switch and reset
// mock profiles, add fake workouts, simulate weeks of training, and show
// computed values next to the UI. Every tool that writes data refuses the real
// profile, so testing can never damage real training data.

import { useEffect, useState } from 'preact/hooks';
import { DAY, HOUR, WEEK, clock } from '../core/clock';
import { fmtDate, fmtTime } from '../core/format';
import {
  MAIN_PROFILE,
  inspectMode,
  loadProfile,
  nowSec,
  profileId,
  replaceProfileData,
  reportError,
  resetProfile,
  setDebugEnabled,
  snapshot,
  sortedTemplates,
  workouts,
  exercises,
} from '../state/store';
import { wakeLockHeld } from '../state/wakeLock';
import { Sheet, Stepper } from '../ui/components';
import { generateWorkouts, stateFromHistory } from './generate';
import { MOCK_PROFILES, buildMockProfile, dayStart, isMockProfile } from './profiles';

function describeOffset(): string {
  const s = clock.state();
  if (s.frozenAt !== null) return 'frozen';
  if (s.offsetMs === 0) return 'real time';
  const sign = s.offsetMs > 0 ? '+' : '−';
  const abs = Math.abs(s.offsetMs);
  const d = Math.floor(abs / DAY);
  const h = Math.floor((abs % DAY) / HOUR);
  const m = Math.round((abs % HOUR) / 60000);
  return `${sign}${d ? `${d}d ` : ''}${h}h ${m}m`;
}

function switchTo(id: string) {
  const gen = isMockProfile(id) ? () => buildMockProfile(id) : undefined;
  loadProfile(id, gen).catch(reportError);
}

export function DebugPanel() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        style={{
          // Bottom left, above the workout bar, so it never covers a header button.
          position: 'fixed',
          left: 10,
          bottom: 'calc(var(--tabbar-h) + var(--safe-bottom) + 72px)',
          zIndex: 55,
          opacity: 0.9,
          padding: '4px 8px',
          borderRadius: 8,
          background: '#3b2a00',
          color: '#ffd76a',
          fontSize: 11,
          fontWeight: 800,
          letterSpacing: '0.06em',
        }}
      >
        DBG{clock.isAltered() ? ' ⏱' : ''}
      </button>
      {open && <DebugSheet onClose={() => setOpen(false)} />}
    </>
  );
}

function DebugSheet(props: { onClose: () => void }) {
  const isMain = profileId.value === MAIN_PROFILE;
  const now = new Date(nowSec.value);
  const [daysAgo, setDaysAgo] = useState(0);
  const [duration, setDuration] = useState(60);
  const [templateIdx, setTemplateIdx] = useState(0);
  const [setsPer, setSetsPer] = useState(3);
  const [weeks, setWeeks] = useState(4);
  const [perWeek, setPerWeek] = useState(4);
  const [progress, setProgress] = useState(60);
  const [persisted, setPersisted] = useState<string>('…');

  useEffect(() => {
    navigator.storage?.persisted?.().then((p) => setPersisted(p ? 'yes' : 'no'), () => setPersisted('unknown'));
  }, []);

  const templates = sortedTemplates.value;
  const jump = (ms: number) => clock.jump(ms);

  const addFake = () => {
    const t = templates[templateIdx];
    if (!t) return;
    const from = dayStart(daysAgo, clock.nowMs());
    const [w] = generateWorkouts({
      fromMs: from,
      toMs: from + DAY,
      perWeek: 7,
      templates: [t],
      exercises: exercises.value,
      progression: 0.6,
      seed: Date.now() % 100000,
      state: stateFromHistory(workouts.value),
      setsPerExercise: setsPer,
    });
    if (!w) return;
    const fake = { ...w, finishedAt: new Date(Date.parse(w.startedAt) + duration * 60_000).toISOString() };
    replaceProfileData({ ...snapshot(), workouts: [...workouts.value, fake] }).catch(reportError);
  };

  const simulate = () => {
    const from = clock.nowMs();
    const to = from + weeks * WEEK;
    const generated = generateWorkouts({
      fromMs: from,
      toMs: to,
      perWeek,
      templates,
      exercises: exercises.value,
      progression: progress / 100,
      seed: Date.now() % 100000,
      state: stateFromHistory(workouts.value),
    });
    replaceProfileData({ ...snapshot(), workouts: [...workouts.value, ...generated] })
      .then(() => clock.setTo(to))
      .catch(reportError);
  };

  return (
    <Sheet title="Debug" onClose={props.onClose}>
      <div class="section-label" style={{ marginTop: 12 }}>
        Time
      </div>
      <div class="pad stack" style={{ gap: 8 }}>
        <div class="row-between">
          <span class="num" style={{ fontWeight: 700 }}>
            {fmtDate(now.toISOString(), true)} {fmtTime(now.toISOString())}
          </span>
          <span class="badge">{describeOffset()}</span>
        </div>
        <div class="chips">
          {clock.state().frozenAt === null ? (
            <button class="chip" onClick={() => clock.freeze()}>
              Freeze
            </button>
          ) : (
            <button class="chip on" onClick={() => clock.unfreeze()}>
              Unfreeze
            </button>
          )}
          <button class="chip" onClick={() => jump(HOUR)}>+1h</button>
          <button class="chip" onClick={() => jump(16 * HOUR)}>+16h</button>
          <button class="chip" onClick={() => jump(DAY)}>+1d</button>
          <button class="chip" onClick={() => jump(56 * HOUR)}>+56h</button>
          <button class="chip" onClick={() => jump(WEEK)}>+1w</button>
          <button class="chip" onClick={() => jump(8 * WEEK)}>+8w</button>
          <button class="chip" onClick={() => jump(-DAY)}>−1d</button>
          <button class="chip" onClick={() => clock.reset()}>
            Real time
          </button>
        </div>
      </div>

      <div class="section-label">Profiles</div>
      <div class="list">
        {[{ id: MAIN_PROFILE, label: 'Real data', about: 'Your training. Debug tools never write here.' }, ...MOCK_PROFILES].map((p) => (
          <button key={p.id} class="list-row" onClick={() => switchTo(p.id)}>
            <div class="grow">
              <div class="name" style={{ color: p.id === profileId.value ? 'var(--accent)' : undefined }}>
                {p.label} <span class="faint small">({p.id})</span>
              </div>
              <div class="sub">{p.about}</div>
            </div>
          </button>
        ))}
      </div>
      <div class="pad" style={{ marginTop: 8 }}>
        <button
          class="btn small ghost block"
          disabled={isMain}
          onClick={() => {
            const id = profileId.value;
            resetProfile(id, isMockProfile(id) ? () => buildMockProfile(id) : undefined).catch(reportError);
          }}
        >
          Reset this profile to its generated data
        </button>
      </div>

      <div class="section-label">Fake workout</div>
      {isMain ? (
        <div class="pad small muted">Switch to a test profile to add fake workouts.</div>
      ) : (
        <div class="pad stack" style={{ gap: 8 }}>
          <div class="chips">
            {templates.map((t, i) => (
              <button key={t.id} class={`chip ${i === templateIdx ? 'on' : ''}`} onClick={() => setTemplateIdx(i)}>
                {t.name}
              </button>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
            <div>
              <div class="tiny muted">DAYS AGO</div>
              <Stepper value={daysAgo} step={1} min={0} max={365} decimals={false} format={String} onChange={setDaysAgo} />
            </div>
            <div>
              <div class="tiny muted">MINUTES</div>
              <Stepper value={duration} step={5} min={5} max={240} decimals={false} format={String} onChange={setDuration} />
            </div>
            <div>
              <div class="tiny muted">SETS EACH</div>
              <Stepper value={setsPer} step={1} min={1} max={8} decimals={false} format={String} onChange={setSetsPer} />
            </div>
          </div>
          <button class="btn small block" disabled={!templates.length} onClick={addFake}>
            Add workout
          </button>
        </div>
      )}

      <div class="section-label">Simulation</div>
      {isMain ? (
        <div class="pad small muted">Switch to a test profile to simulate training.</div>
      ) : (
        <div class="pad stack" style={{ gap: 8 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
            <div>
              <div class="tiny muted">WEEKS</div>
              <Stepper value={weeks} step={1} min={1} max={52} decimals={false} format={String} onChange={setWeeks} />
            </div>
            <div>
              <div class="tiny muted">PER WEEK</div>
              <Stepper value={perWeek} step={1} min={1} max={7} decimals={false} format={String} onChange={setPerWeek} />
            </div>
            <div>
              <div class="tiny muted">+1 REP CHANCE</div>
              <Stepper value={progress} step={10} min={0} max={100} decimals={false} format={(v) => `${v}%`} onChange={setProgress} />
            </div>
          </div>
          <button class="btn small block" disabled={!templates.length} onClick={simulate}>
            Simulate from now and jump the clock to the end
          </button>
        </div>
      )}

      <div class="section-label">Inspect</div>
      <div class="pad stack" style={{ gap: 8 }}>
        <button class={`chip ${inspectMode.value ? 'on' : ''}`} onClick={() => (inspectMode.value = !inspectMode.value)}>
          Show computed values (e1RM, fatigue, level fractions)
        </button>
        <div class="inspect">
          wake lock {wakeLockHeld() ? 'held' : 'not held'} · storage persisted {persisted} · workouts {workouts.value.length}
        </div>
        <button class="btn small ghost block" onClick={() => setDebugEnabled(false)}>
          Turn debug off
        </button>
      </div>
    </Sheet>
  );
}
