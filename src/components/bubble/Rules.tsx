import { useEffect } from 'preact/hooks';
import { X } from 'lucide-preact';
import { BETS, BUY_STEP, LUCKY, LUCKY_IDS, edgeLabel, paysLabel } from '../../../shared/bubble.ts';
import { money } from '../../format.ts';

/** Bets that share a row, by the first of them. */
const ROWS: [string, string][] = [
  ['Pass Line and Come', 'pass'],
  ['Place 6 or 8', 'place6'], ['Place 5 or 9', 'place5'], ['Place 4 or 10', 'place4'], ['Place 3 or 11', 'place3'], ['Place 2 or 12', 'place2'],
  ['Buy 6 or 8', 'buy6'], ['Buy 5 or 9', 'buy5'], ['Buy 4 or 10', 'buy4'], ['Buy 3 or 11', 'buy3'], ['Buy 2 or 12', 'buy2'],
  ['Field', 'field'],
  ['Hard 6 or 8', 'hard6'], ['Hard 4 or 10', 'hard4'],
  ['Seven', 'any7'], ['Any craps', 'anycraps'], ['Two or twelve', 'aces'], ['Three or eleven', 'yo'], ['Horn', 'horn'], ['C&E', 'ce'],
  ...LUCKY_IDS.map((id): [string, string] => [LUCKY[id].label, id]),
];

export function BubbleRules({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const main = BETS.get('pass')!;
  const side = BETS.get('low')!;
  return (
    <div class="overlay cp-rules" role="dialog" aria-modal="true" aria-labelledby="bub-rules-title" onClick={onClose}>
      <div class="cp-rules-card" onClick={(e) => e.stopPropagation()}>
        <header class="cp-rules-head">
          <h2 id="bub-rules-title">Bubble Craps</h2>
          <button type="button" class="cp-rules-close" onClick={onClose} aria-label="Close" autoFocus>
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div class="cp-rules-body">
          <section>
            <h3>The basics</h3>
            <p>This is crapless craps, on a machine of your own. Bet the Pass Line and roll. A 7 on that first roll wins even money. Every other number, 2, 3, 11 and 12 included, becomes the point, so the first roll can't lose.</p>
            <p>Then keep rolling. If the point comes up before a 7, the Pass Line wins. If the 7 comes first, it loses, along with nearly everything else on the felt. The price of a first roll that can't lose is that an 11 doesn't win on it either, and 2, 3, 11 and 12 are hard points to make. The house keeps {edgeLabel('pass')} of a Pass Line bet, against 1.41% at the craps table.</p>
          </section>
          <section>
            <h3>Come and odds</h3>
            <p>A Come bet is a Pass Line bet that starts in the middle of a round. A 7 on the next roll wins it, and any other number becomes its own point. It moves to that number's box and wins when the number comes up again before a 7.</p>
            <p>Once a bet has its number, you can put odds behind it. They pay what the number is really worth, so the house has no edge on them. The most is 5 times your bet on 6 and 8, 4 times on 5 and 9, 3 times on 4 and 10, twice on 3 and 11, and your bet again on 2 and 12. For odds on a Come bet, tap the number it's on.</p>
          </section>
          <section>
            <h3>Place and Buy</h3>
            <p>Both win when their number comes up before a 7. Place bets pay a little under the true odds. Buy bets pay the true odds and go in {money(BUY_STEP)}s, and the house keeps $1 of the winnings for each {money(BUY_STEP)}. Tap a number's big box to place it.</p>
          </section>
          <section>
            <h3>Lucky Roller</h3>
            <p>A bet that you'll roll every number in a set before a 7: 2 to 6, 8 to 12, or all ten. The numbers light up as you roll them. These bets go down only when none are lit, so right after a 7 or before your first roll, and then stay until they win or a 7 takes them.</p>
          </section>
          <section>
            <h3>What every bet pays</h3>
            <table class="bub-odds-table">
              <thead><tr><th scope="col">Bet</th><th scope="col">Pays</th><th scope="col">House edge</th></tr></thead>
              <tbody>{ROWS.map(([name, id]) => <tr key={id}><th scope="row">{name}</th><td>{paysLabel(id)}</td><td>{edgeLabel(id)}</td></tr>)}</tbody>
            </table>
          </section>
          <section>
            <h3>Good to know</h3>
            <p>Before there's a point, Place, Buy and Hard way bets and odds on Come bets are off: they can't win or lose. Winning bets stay up for the next roll, except Come bets, odds and Lucky Roller, which come back with what they won.</p>
            <p>You can take any bet down except a Pass Line bet with a point, a Come bet on its number and a Lucky Roller bet under way. Those stay when you leave, and they'll be on the felt, point and all, at the next machine you sit at. The rest come back to your bankroll.</p>
            <p>Lucky Roller, Hard way and one roll bets are {money(side.min)} to {money(side.max)}. The others start at {money(main.min)} and go up to {money(main.max)}, in the steps that make every win whole dollars.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
