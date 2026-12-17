// Strength levels, opened by tapping a level on Home: the main level as a
// wheel of all eight anchors, then per anchor its level, the fill toward the
// next one with the kg still missing, and the best recent set.

import { useEffect, useRef } from 'preact/hooks';
import { fmtLevel, fmtShortDate } from '../../core/format';
import type { AnchorId } from '../../core/types';
import { ANCHOR_LABELS, STANDARDS, kgToNextLevel } from '../../core/levels';
import { anchorStatuses, buff, exercisesById, inspectMode, level, settings } from '../../state/store';
import { push } from '../../state/nav';
import { Screen, SetText } from '../components';
import { AnchorEmblem } from '../LevelEmblems';
import { IconLevelUp } from '../icons';
import { LevelWheel } from '../LevelWheel';

export function AnchorsScreen(props: { anchor?: AnchorId }) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (props.anchor) list.current?.children[statuses.findIndex((s) => s.anchor === props.anchor)]?.scrollIntoView();
  }, []);
  const statuses = anchorStatuses.value;
  const anyBw = statuses[0]?.bodyweightKnown;
  return (
    <Screen back title="Strength levels">
      <LevelWheel level={level.value} buff={buff.value} goal={settings.value.workoutsPerWeek} anchors={statuses} />
      {!anyBw && (
        <div class="hint quiet">No bodyweight logged yet, so the standards assume {statuses[0]?.bodyweight ?? 80} kg. Add it in Settings.</div>
      )}
      <div ref={list} class="list" style={{ marginTop: 12 }}>
        {statuses.map((s) => {
          const ex = s.exerciseId ? exercisesById.value.get(s.exerciseId) : undefined;
          const whole = Math.floor(s.level + 1e-9);
          const frac = s.level >= 10 ? 1 : s.level - whole;
          const std = STANDARDS.anchors[s.anchor];
          const missing = kgToNextLevel(s);
          return (
            <button key={s.anchor} class="list-row" style={{ alignItems: 'flex-start' }} onClick={() => ex && push({ kind: 'exerciseDetail', id: ex.id })}>
              {/* Unrated anchors dim like stale ones, so a never-trained muscle never looks more alive than a trained one. */}
              <AnchorEmblem anchor={s.anchor} level={s.level} size={64} stale={s.stale || !s.rated} />
              <div class="grow">
                <div class="row-between">
                  <span class="name" style={{ minWidth: 0 }}>
                    {ANCHOR_LABELS[s.anchor]}
                  </span>
                  <span class="num" style={{ fontWeight: 700, fontSize: 18 }}>
                    {fmtLevel(s.level)}
                  </span>
                </div>
                <div class="sub">{ex?.name ?? std.lift}</div>
                <div class="level-progress">
                  <div class="bar">
                    <i style={{ width: `${s.rated ? frac * 100 : 0}%`, opacity: s.stale ? 0.4 : 1 }} />
                  </div>
                  {missing && (
                    <span class="num" role="img" aria-label={`${missing} kg to level up`}>
                      {missing} kg <IconLevelUp size={15} />
                    </span>
                  )}
                </div>
                {s.best && (
                  <div class="row-between small muted">
                    <SetText weight={s.best.weight} reps={s.best.reps} added={std.load === 'bodyweightPlusAdded'} />
                    <span>{fmtShortDate(s.best.at)}</span>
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
      <div class="pad small muted" style={{ marginTop: 16 }}>
        Levels use the best set of each anchor's last 8 weeks of training against Strength Level's standards for men at your bodyweight.
        Sets above 12 reps do not count.
      </div>
    </Screen>
  );
}
