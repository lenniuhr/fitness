// Anchor detail, opened by tapping the über ring: the main level as a wheel of
// all eight anchors, then per anchor its level and rank, the kg still missing
// to the next rank, the fill toward the next level, the best recent set and a
// stale marker.

import { fmtKg, fmtLevel, fmtLoad, fmtShortDate } from '../../core/format';
import { ANCHOR_LABELS, STANDARDS, nextRank, rankName } from '../../core/levels';
import { anchorStatuses, exercisesById, inspectMode, uber } from '../../state/store';
import { push } from '../../state/nav';
import { AnchorEmblem } from '../BodyIcon';
import { Header } from '../components';
import { LevelWheel } from '../LevelWheel';

export function AnchorsScreen() {
  const statuses = anchorStatuses.value;
  const anyBw = statuses[0]?.bodyweightKnown;
  return (
    <div>
      <Header back title="Strength levels" />
      <LevelWheel level={uber.value} anchors={statuses} />
      {!anyBw && (
        <div class="hint quiet">No bodyweight logged yet, so the standards assume {statuses[0]?.bodyweight ?? 80} kg. Add it in Settings.</div>
      )}
      <div class="list" style={{ marginTop: 12 }}>
        {statuses.map((s) => {
          const ex = s.exerciseId ? exercisesById.value.get(s.exerciseId) : undefined;
          const whole = Math.floor(s.level + 1e-9);
          const frac = s.level >= 10 ? 1 : s.level - whole;
          const std = STANDARDS.anchors[s.anchor];
          const next = nextRank(s);
          return (
            <button key={s.anchor} class="list-row" style={{ alignItems: 'flex-start' }} onClick={() => ex && push({ kind: 'exerciseDetail', id: ex.id })}>
              {/* Unrated anchors dim like stale ones, so a never-trained muscle never looks more alive than a trained one. */}
              <AnchorEmblem anchor={s.anchor} level={s.level} size={64} stale={s.stale || !s.rated} />
              <div class="grow">
                <div class="row-between">
                  <span class="name" style={{ minWidth: 0 }}>
                    {ANCHOR_LABELS[s.anchor]}
                  </span>
                  {/* The level and rank stay on one line on a narrow phone; the name gives way instead. */}
                  <span class="num" style={{ fontWeight: 700, fontSize: 18, whiteSpace: 'nowrap', flexShrink: 0 }}>
                    {s.rated ? fmtLevel(s.level) : '0'}
                    <span class="small muted" style={{ fontWeight: 500 }}>
                      {' · '}
                      {s.rated ? rankName(s.level) : 'unrated'}
                    </span>
                  </span>
                </div>
                <div class="row-between">
                  <span class="sub">{ex?.name ?? std.lift}</span>
                  {next && (
                    <span class="small muted num" style={{ flexShrink: 0 }}>
                      {next.kg} kg to {next.name}
                    </span>
                  )}
                </div>
                <div class="bar" style={{ margin: '8px 0 6px' }}>
                  <i style={{ width: `${s.rated ? frac * 100 : 0}%`, opacity: s.stale ? 0.4 : 1 }} />
                </div>
                <div class="small muted num">
                  {s.best ? (
                    <>
                      Best {fmtLoad(s.best.weight, std.load === 'bodyweightPlusAdded')} × {s.best.reps} · e1RM {fmtKg(Math.round(s.best.e1rm))} kg · {fmtShortDate(s.best.at)}
                    </>
                  ) : (
                    'No set yet in 12 reps or fewer'
                  )}
                </div>
                {s.stale && (
                  <div style={{ marginTop: 4 }}>
                    <span class="badge warn">STALE</span>
                    <span class="small muted"> last done {s.lastDone ? fmtShortDate(s.lastDone) : ''}, over 8 weeks ago</span>
                  </div>
                )}
                {inspectMode.value && (
                  <div class="inspect" style={{ marginTop: 4 }}>
                    level {s.level.toFixed(3)} · decayed(v2) {s.decayedLevel.toFixed(3)} · tiers {s.tiers.map((t) => t.toFixed(1)).join('/')} · bw {s.bodyweight}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
      <div class="pad small faint" style={{ marginTop: 16 }}>
        Levels use the best set of each anchor's last 8 weeks of training against Strength Level's standards for men at your bodyweight.
        Warmups and sets above 12 reps do not count.
      </div>
    </div>
  );
}
