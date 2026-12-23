import { useEffect } from 'preact/hooks';
import { X } from 'lucide-preact';
import {
  BETS, CELLS, LUCKY, MAX_WIN, MOTHERLODE, PAYS, PRIZES, RUSH_DIGS, RUSH_START, SMASH_ODDS, SYMBOLS, TUNNEL,
} from '../../../shared/brock.ts';
import { JACKPOT_CONTRIB_CENTS, JACKPOT_ODDS, JACKPOT_SEED } from '../../../shared/slots.ts';
import { money } from '../../format.ts';
import { NAMES, Symbol } from './Symbols.tsx';

export function BrockRules({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div class="overlay cp-rules" role="dialog" aria-modal="true" aria-labelledby="bb-rules-title" onClick={onClose}>
      <div class="cp-rules-card" onClick={(e) => e.stopPropagation()}>
        <header class="cp-rules-head">
          <h2 id="bb-rules-title">Brock Bottom</h2>
          <button type="button" class="cp-rules-close" onClick={onClose} aria-label="Close" autoFocus>
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div class="cp-rules-body">
          <section>
            <h3>The basics</h3>
            <p>Land the same symbol on three, four or five reels in a row from the left, in any position. Every combination of positions is a way, and each way pays. Two hard hats on the first reel and one on each of the next two make two ways.</p>
            <table class="bb-pays">
              <thead><tr><th scope="col">Pays per way</th><th scope="col">3 reels</th><th scope="col">4</th><th scope="col">5</th></tr></thead>
              <tbody>
                {[...SYMBOLS].reverse().map((s) => (
                  <tr key={s}>
                    <th scope="row"><Symbol tile={s} /> {NAMES[s]}</th>
                    {PAYS[s].map((p, i) => <td key={i}>{p / 5}×</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
            <p>Payouts are multiples of your bet. Dynamite is wild: it stands in for any symbol above, and never lands on the first reel. Displayed wins include your stake, so a small hit can return less than you bet.</p>
          </section>
          <section>
            <h3>Brock smash</h3>
            <p>About one spin in {SMASH_ODDS}, Brock hits the machine and turns the whole second, third or fourth reel wild. Picks and diamonds on it stay where they are.</p>
          </section>
          <section>
            <h3>The tunnel</h3>
            <p>There are {TUNNEL} feet of rock between Brock and the diamonds. Every pick that lands digs one foot, and the last one always starts a Diamond Rush.</p>
            <p><strong>The distance is real.</strong> It's a count, not a picture: it never goes back, and it's saved when you leave. Each bet has a tunnel of its own, so changing your bet changes tunnels, and the one you left waits for you. A tunnel takes about 91 spins to dig.</p>
          </section>
          <section>
            <h3>Diamond Rush</h3>
            <p>{LUCKY} or more diamonds on one paid spin start a Rush too, however far the tunnel has got. That's about 1 spin in 200. Counting both ways in, there's a Rush about every 62 spins.</p>
            <p>The board turns to rock, with at least {RUSH_START} diamonds already in it, and you get {RUSH_DIGS} free digs. Diamonds stay where they land, and each time any turn up you're back to {RUSH_DIGS} digs. When you run out, every diamond on the board pays what's written on it: {PRIZES.map(([p]) => `${p}×`).join(', ').replace(/, ([^,]*)$/, ' or $1')} your bet.</p>
            <p>Fill all {CELLS} cells and it's the <strong>Motherlode</strong>: everything pays {MOTHERLODE}×. That's about 1 Rush in 100. A Rush pays 25× your bet on average, but most pay less than that. You can leave anytime, and it will be here when you get back.</p>
          </section>
          <section>
            <h3>The progressive jackpot</h3>
            <p>Starts at {money(JACKPOT_SEED)} and grows by {JACKPOT_CONTRIB_CENTS}% of every paid spin across all Brock Bottom tables. Any paid spin can trigger it at random, whatever lands. Higher bets scale your odds proportionally: 1 in {JACKPOT_ODDS.toLocaleString()} per dollar bet (1 in {(JACKPOT_ODDS / BETS[0]).toLocaleString()} at {money(BETS[0])}, 1 in {(JACKPOT_ODDS / BETS[BETS.length - 1]).toLocaleString()} at {money(BETS[BETS.length - 1])}).</p>
          </section>
          <section>
            <h3>The odds</h3>
            <p>A round pays at most {MAX_WIN.toLocaleString()}× your bet, the Rush included, with any jackpot on top. Over the long run the machine returns about 94% of what's bet: about 50.5% from the reels, 40% from Diamond Rushes and 3.3% from the jackpot. The house keeps the rest, however long you dig.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
