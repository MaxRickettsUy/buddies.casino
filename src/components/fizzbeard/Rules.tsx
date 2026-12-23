import { useEffect } from 'preact/hooks';
import { X } from 'lucide-preact';
import {
  BUBBLES, BUBBLE_PRIZES, EXTRA_SPINS, FIT_SPINS, FIT_WILDS, FREE_SPINS, HAPPY_HICCUP_ODDS, HICCUP_ODDS, MAX_SWIGS, MAX_WIN, OVERFLOW_ODDS, PAYS, SWIGS_PER_ROUND, SYMBOLS,
} from '../../../shared/fizzbeard.ts';
import { JACKPOT_CONTRIB_CENTS, JACKPOT_ODDS, JACKPOT_SEED } from '../../../shared/slots.ts';
import { money } from '../../format.ts';
import { NAMES, Symbol } from './Symbols.tsx';

export function FizzbeardRules({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div class="overlay cp-rules" role="dialog" aria-modal="true" aria-labelledby="fz-rules-title" onClick={onClose}>
      <div class="cp-rules-card" onClick={(e) => e.stopPropagation()}>
        <header class="cp-rules-head">
          <h2 id="fz-rules-title">Fizzbeard's Folly</h2>
          <button type="button" class="cp-rules-close" onClick={onClose} aria-label="Close" autoFocus>
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div class="cp-rules-body">
          <section>
            <h3>The basics</h3>
            <p>Land the same symbol on three, four or five reels in a row from the left, in any position. Every combination of positions is a way, and each way pays. Two hats on the first reel and one on each of the next two make two ways.</p>
            <table class="fz-pays">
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
            <p>Payouts are multiples of your bet. Wilds stand in for any symbol above, except on the first reel. Displayed wins include your stake, so a small hit can return less than you bet.</p>
          </section>
          <section>
            <h3>Hiccups</h3>
            <p>About one spin in {HICCUP_ODDS}, Fizzbeard hiccups and his wand turns 2 to 4 symbols wild. In Happy Hour it's about one in {HAPPY_HICCUP_ODDS}.</p>
          </section>
          <section>
            <h3>The three balls</h3>
            <p>Every fizz that lands goes in its own ball. When a ball runs over, its game starts.</p>
            <table class="fz-pays">
              <thead><tr><th scope="col">Ball</th><th scope="col">Runs over</th><th scope="col">Pays on average</th></tr></thead>
              <tbody>
                <tr><th scope="row"><Symbol tile="mini" /> Mini</th><td>1 spin in 79</td><td>4×</td></tr>
                <tr><th scope="row"><Symbol tile="minor" /> Minor</th><td>1 in 152</td><td>13×</td></tr>
                <tr><th scope="row"><Symbol tile="fizz" /> Fizzbeard's</th><td>1 in 267</td><td>59×</td></tr>
              </tbody>
            </table>
            <p><strong>How full a ball looks is just for show.</strong> Every fizz has the same odds of triggering its bonus (1 in {OVERFLOW_ODDS.mini} for the mini, 1 in {OVERFLOW_ODDS.minor} for the minor, 1 in {OVERFLOW_ODDS.fizz} for the big one), no matter how full it looks.</p>
          </section>
          <section>
            <h3>The mini: bubbles</h3>
            <p>{BUBBLES} bubbles float out and burst. Each pays {BUBBLE_PRIZES.map(([p]) => `${p}×`).join(', ').replace(/, ([^,]*)$/, ' or $1')} your bet, and most pay {BUBBLE_PRIZES[0][0]}×.</p>
          </section>
          <section>
            <h3>The minor: a hiccup fit</h3>
            <p>{FIT_SPINS} free spins where Fizzbeard hiccups on every spin, turning {FIT_WILDS} symbols wild. Any fizz that lands raises your win multiplier, just like in Happy Hour below.</p>
          </section>
          <section>
            <h3>The big one: Happy Hour</h3>
            <p>{FREE_SPINS} free spins at your bet. Every fizz, whatever its size, is a swig, and each swig adds 1× to all wins for the rest of the hour, up to {MAX_SWIGS + 1}×. Every {SWIGS_PER_ROUND}th swig buys {EXTRA_SPINS} more spins. If the minor triggers on the same spin, its {FIT_SPINS} spins are added too. You can leave anytime — your progress and remaining free spins are saved.</p>
          </section>
          <section>
            <h3>The progressive jackpot</h3>
            <p>Starts at {money(JACKPOT_SEED)} and grows by {JACKPOT_CONTRIB_CENTS}% of every paid spin across all Fizzbeard's Folly tables. Any paid spin can trigger it at random regardless of the reels or the balls. Higher bets scale your odds proportionally: 1 in {JACKPOT_ODDS.toLocaleString()} per dollar bet (1 in {(JACKPOT_ODDS / 5).toLocaleString()} at $5, 1 in {(JACKPOT_ODDS / 50).toLocaleString()} at $50).</p>
          </section>
          <section>
            <h3>The odds</h3>
            <p>A round pays at most {MAX_WIN.toLocaleString()}× your bet, free spins included, with any jackpot on top. Over the long run the machine returns about 94% of what's bet: about 54.5% from the reels on paid spins, 5.5% from the mini, 9% from the minor, 22% from Happy Hour and 3.3% from the jackpot.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
