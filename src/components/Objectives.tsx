import { useEffect, useState } from 'preact/hooks';
import type { ObjectiveView, ObjectivesView } from '../../shared/objectives.ts';
import { money } from '../format.ts';
import { type ObjectiveNote, objectivesChanged, useObjectives } from '../net.ts';

/**
 * Daily objectives on screen (docs/objectives-plan.md): those of today's three still to do, with a
 * bar for each, in the lobby and at the top of the table menu's Games tab, and a note at the table
 * as one is done, when its card goes. They never pop up on their own.
 */

function Row({ o }: { o: ObjectiveView }) {
  const share = Math.min(1, o.progress / o.target);
  return (
    <li class="objective">
      <div class="objective-head">
        <p class="objective-label">{o.label}</p>
        <span class="objective-reward">{money(o.reward)}</span>
      </div>
      <div class="objective-progress">
        <span class="objective-bar" role="progressbar" aria-valuemin={0} aria-valuemax={o.target} aria-valuenow={o.progress} aria-label={o.label}>
          <span class="objective-fill" style={{ width: `${share * 100}%` }} />
        </span>
        <span class="objective-count">
          {o.progress} of {o.target}
        </span>
      </div>
    </li>
  );
}

/** What's left of today's three, easy first. */
function ObjectivesList({ view }: { view: ObjectivesView }) {
  const left = view.objectives.filter((o) => !o.done);
  if (!left.length) return null;
  return (
    <ul class="objectives">
      {left.map((o) => (
        <Row key={o.id} o={o} />
      ))}
    </ul>
  );
}

/** How many of today's are done, for a heading's corner: all that's left to say once they all are. */
function doneSoFar({ objectives }: ObjectivesView) {
  const done = objectives.filter((o) => o.done).length;
  return done === objectives.length ? 'All done' : `${done} of ${objectives.length} done`;
}

/** The lobby's: what's left of today's three, under the leaderboard and the Vault. */
export function TodayCard() {
  const view = useObjectives();
  if (!view) return null;
  return (
    <section class="today" aria-labelledby="today-title">
      <div class="today-head">
        <h2 id="today-title" class="today-title">
          Today's objectives
        </h2>
        <span class="today-meta">{doneSoFar(view)}. New ones at midnight</span>
      </div>
      <ObjectivesList view={view} />
    </section>
  );
}

/** The table menu's: the same, at the top of the Games tab. */
export function MenuObjectives() {
  const view = useObjectives();
  if (!view) return null;
  return (
    <section class="menu-objectives" aria-labelledby="menu-objectives-title">
      <h2 id="menu-objectives-title" class="panel-title">
        Today's objectives <span class="today-meta">{doneSoFar(view)}</span>
      </h2>
      <ObjectivesList view={view} />
    </section>
  );
}

/**
 * Said at the table for a few seconds as one is done: the money is already in your bankroll. It
 * waits while `hold` is on, for reels and dice still moving, so it can't give their result away.
 * The word comes just before the round it's about, so it waits a moment for that too.
 */
export function ObjectiveDoneNote({ note, hold = false, onDone }: { note: ObjectiveNote; hold?: boolean; onDone: () => void }) {
  const [said, setSaid] = useState(false);
  useEffect(() => {
    if (hold && !said) return;
    const t = said
      ? setTimeout(onDone, 4500)
      : setTimeout(() => {
          setSaid(true);
          objectivesChanged();
        }, 150);
    return () => clearTimeout(t);
  }, [said, hold && !said]);
  if (!said) return null;
  return (
    <div class={`objective-note tier-${note.tier}`} role="status" key={note.id}>
      <span class="objective-note-kicker">Objective done: +{money(note.reward)}</span>
      <span class="objective-note-label">{note.label}</span>
    </div>
  );
}
