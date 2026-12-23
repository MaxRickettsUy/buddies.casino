import { X } from 'lucide-preact';
import { useEffect } from 'preact/hooks';
import { LIMITS, paysLabel } from '../../../shared/craps.ts';

/**
 * How to play craps, opened from the Rules button on the felt. Written to be read quickly by
 * someone who has never played: short sentences, one idea each, and the payouts taken from
 * shared/craps.ts so they always match what the table pays.
 */

const pays = (id: string) => paysLabel(id);

export function CrapsRules({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div class="overlay cp-rules" role="dialog" aria-modal="true" aria-labelledby="cp-rules-title" onClick={onClose}>
      <div class="cp-rules-card" onClick={(e) => e.stopPropagation()}>
        <header class="cp-rules-head">
          <h2 id="cp-rules-title">How to play craps</h2>
          <button type="button" class="cp-rules-close" onClick={onClose} aria-label="Close" autoFocus>
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <div class="cp-rules-body">
          <section>
            <h3>The idea</h3>
            <p>Players take turns throwing two dice as the shooter, while everyone at the table bets against the house.</p>
            <p>When the dice reach you, throw or let them pass (you can also turn off Shoot in the table menu).</p>
          </section>

          <section>
            <h3>A hand</h3>
            <p>The first throw is the come-out roll.</p>
            <ul>
              <li>
                <strong>7 or 11:</strong> the Pass Line wins.
              </li>
              <li>
                <strong>2, 3 or 12:</strong> the Pass Line loses.
              </li>
              <li>
                <strong>4, 5, 6, 8, 9 or 10:</strong> that number becomes the point. A white ON marker goes on its box.
              </li>
            </ul>
            <p>Once there is a point, the shooter keeps throwing.</p>
            <ul>
              <li>If the point comes up before a 7, the Pass Line wins. The next throw is a new come-out roll, and the shooter keeps the dice.</li>
              <li>If a 7 comes up first, the Pass Line loses. This is called a seven-out. The dice go to the next player.</li>
            </ul>
            <p>Other numbers don't decide the Pass Line, though they can still settle your other bets.</p>
          </section>

          <section>
            <h3>The bets</h3>
            <dl class="cp-rules-bets">
              <dt>Pass Line</dt>
              <dd>The main line bet. Pays {pays('pass')}.</dd>

              <dt>Don't Pass</dt>
              <dd>The opposite of the Pass Line. On the come-out roll it wins on 2 or 3, loses on 7 or 11, and 12 is a tie. After that it wins if a 7 comes before the point. Pays {pays('dont')}.</dd>

              <dt>Odds</dt>
              <dd>
                <p>An extra bet behind your Pass Line or Don't Pass bet once a point is set. Pays true odds with zero house edge.</p>
                <table class="cp-rules-odds">
                  <thead>
                    <tr>
                      <th>Point</th>
                      <th>Pass Line odds pay</th>
                      <th>Don't Pass odds pay</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(
                      [
                        [4, '4 or 10', 3],
                        [5, '5 or 9', 4],
                        [6, '6 or 8', 5],
                      ] as const
                    ).map(([n, label, most]) => (
                      <tr key={n}>
                        <td>{label}</td>
                        <td>
                          {pays(`odds-come${n}`)}, up to {most}x
                        </td>
                        <td>{pays(`odds-dontcome${n}`)}, up to 6x</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </dd>

              <dt>Come and Don't Come</dt>
              <dd>Works like Pass Line and Don't Pass, placed after a point is set. The next roll is its come-out; any point number moves the bet to that box, where you can back it with odds. Come odds are off during a come-out roll and returned if that roll settles the bet.</dd>

              <dt>Place bets</dt>
              <dd>
                Tap a number box to bet that the number comes up before a 7. It pays {pays('place6')} on 6 or 8, {pays('place5')} on 5 or 9, and {pays('place4')} on 4 or 10. A winning Place bet stays down for the next throw. Place bets are off during the come-out roll.
              </dd>

              <dt>Field</dt>
              <dd>A bet on the next throw only. It wins on 2, 3, 4, 9, 10, 11 or 12, and loses on 5, 6, 7 or 8. A 2 pays 2 to 1, a 12 pays 3 to 1, and the others pay 1 to 1.</dd>

              <dt>Hardways</dt>
              <dd>
                A number thrown as a pair, like 3 and 3 for a hard 6. You win if the pair comes before a 7 or before the same number thrown another way. Hard 6 or 8 pays {pays('hard6')}. Hard 4 or 10 pays {pays('hard4')}. Hardways are off during the come-out roll.
              </dd>

              <dt>One-roll bets</dt>
              <dd>
                Bets on the next throw only. Any 7 pays {pays('any7')}. Any craps (2, 3, or 12) pays {pays('anycraps')}. A 2 or 12 pays {pays('aces')}; a 3 or 11 pays {pays('yo')}.
              </dd>

              <dt>Horn</dt>
              <dd>
                Split evenly across 2, 3, 11, and 12 ($4 steps). Pays 27 to 4 on 2 or 12, and 3 to 1 on 3 or 11.
              </dd>

              <dt>C and E</dt>
              <dd>
                Split evenly between Any Craps (2, 3, or 12) and 11 ($2 steps). Pays 3 to 1 on craps and 7 to 1 on 11.
              </dd>
            </dl>
          </section>

          <section>
            <h3>Placing chips</h3>
            <ul>
              <li>Pick a chip at the bottom of the screen, then tap a bet. Press and hold a bet to see what it pays.</li>
              <li>Some bets require specific steps (like $6 steps on Place 6 and 8) so payouts come out in whole dollars; tapping a chip rounds up to the next valid step.</li>
              <li>Max odds adds the maximum allowed odds behind all eligible bets.</li>
              <li>On a phone, Hardways and one-roll bets live under More bets.</li>
              <li>To take a bet down, pick the eraser and tap the bet. A Pass Line bet can't come down once there is a point, and neither can a Come bet that has moved to a number.</li>
              <li>Bets leave your bankroll when you place them and come back when you take them down or win.</li>
            </ul>
          </section>

          <section>
            <h3>Throwing</h3>
            <ul>
              <li>When it's your turn, press Roll. On a phone you can also swipe the dice up. On a computer you can press Space.</li>
              <li>You need a Pass Line or Don't Pass bet to throw a come-out roll.</li>
              <li>After each throw, Roll waits 3 seconds so everyone has time to bet.</li>
              <li>If you don't throw within 20 seconds, the dealer throws for you. If that happens twice in a row, the dice move on.</li>
              <li>When a house player has the dice, press Ready once you're done betting and they'll throw right away.</li>
            </ul>
          </section>

          <section>
            <h3>Good to know</h3>
            <ul>
              <li>Pass Line or Don't Pass with full odds is the best value on the table. The one-roll bets are the worst.</li>
              <li>A winning bet usually stays down for the next throw, and you're paid the winnings. Odds and Come bets return to you with their winnings.</li>
              <li>
                Most bets are ${LIMITS.main.min} to ${LIMITS.main.max.toLocaleString('en-US')}. Hardways and one-roll bets are ${LIMITS.prop.min} to ${LIMITS.prop.max} (a Horn at least $4, and C and E at least $2).
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
