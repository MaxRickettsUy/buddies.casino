import { useEffect } from 'preact/hooks';
import { X } from 'lucide-preact';
import {
  EXTRA_SPINS, FREE_SPINS, HAPPY_HICCUP_ODDS, HICCUP_ODDS, MAX_SWIGS, MAX_WIN, OVERFLOW_ODDS, PAYS, SWIGS_PER_ROUND, SYMBOLS,
} from '../../../shared/fizzbeard.ts';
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
          <h2 id="fz-rules-title">Fizzbeard’s Folly</h2>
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
            <p>Pays are times your bet. A wild stands in for any symbol above, and never lands on the first reel. The win shown includes your returned stake, so a small one can be less than you bet.</p>
          </section>
          <section>
            <h3>Hiccups</h3>
            <p>About one spin in {HICCUP_ODDS}, Fizzbeard hiccups and his wand turns 2 to 4 symbols wild. In Happy Hour it’s about one in {HAPPY_HICCUP_ODDS}.</p>
          </section>
          <section>
            <h3>The Brewball</h3>
            <p>Every fizz that lands goes in the ball. When it runs over, Happy Hour starts.</p>
            <p><strong>How full it looks is only for show.</strong> Each fizz has the same 1 in {OVERFLOW_ODDS} chance of making it run over, whether the ball looks empty or nearly full, so it’s never “due”. Happy Hour comes about once in 150 spins.</p>
          </section>
          <section>
            <h3>Happy Hour</h3>
            <p>{FREE_SPINS} free spins at your bet. Every fizz is a swig, and each swig adds 1× to all wins for the rest of the hour, up to {MAX_SWIGS + 1}×. Every {SWIGS_PER_ROUND}th swig buys {EXTRA_SPINS} more spins. Leave whenever you like: your ball and any free spins are kept.</p>
          </section>
          <section>
            <h3>The odds</h3>
            <p>A round pays at most {MAX_WIN.toLocaleString()}× your bet, Happy Hour included. Over the long run the machine returns about 94% of what’s bet: about 54.5% from paid spins and 39.5% from Happy Hour.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
