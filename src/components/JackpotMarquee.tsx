import { useEffect, useState } from 'preact/hooks';
import type { JackpotViews } from '../../shared/slots.ts';
import { money } from '../format.ts';

const ACROSS = 15;
const DOWN = 3;
/** Where the bulbs are: along the top and bottom, then what's left of the sides. */
const BULBS = [
  ...Array.from({ length: ACROSS }, (_, i) => [i / (ACROSS - 1), 0]),
  ...Array.from({ length: DOWN }, (_, i) => [1, (i + 1) / (DOWN + 1)]),
  ...Array.from({ length: ACROSS }, (_, i) => [1 - i / (ACROSS - 1), 1]),
  ...Array.from({ length: DOWN }, (_, i) => [0, 1 - (i + 1) / (DOWN + 1)]),
];

/** A slot's progressive jackpot, in lights. The number rolls up to what it is, and on whenever it grows. */
export function JackpotMarquee({ game, amount, label = 'Jackpot' }: { game: keyof JackpotViews; /** Not known yet, if null: it holds its place. */ amount: number | null; label?: string }) {
  const [rolled, setRolled] = useState(false);
  const known = amount !== null;
  useEffect(() => {
    if (!known) return;
    // Drawn at nothing first, so there's something to roll from.
    let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => setRolled(true)); });
    return () => cancelAnimationFrame(frame);
  }, [known]);
  const text = known ? money(amount) : '$   ';
  return (
    <span class={`jackpot jackpot-${game}`} role="img" aria-label={known ? `${label} ${text}` : label}>
      <span class="jackpot-sign">
        {[0, 1].map((turn) => (
          <span key={turn} class="jackpot-bulbs">
            {BULBS.map(([x, y], i) => i % 2 === turn && <i key={i} style={{ left: `${x * 100}%`, top: `${y * 100}%` }} />)}
          </span>
        ))}
        <span class="jackpot-label">{label}</span>
        <span class="jackpot-amount" style={{ '--chars': text.length }}>
          {/* Counted from the right, so each drum stays itself when the number gets longer. */}
          {Array.from(text, (ch, i) => {
            const digit = ch >= '0' && ch <= '9';
            return digit || ch === ' ' ? (
              <span key={text.length - i} class="jackpot-drum">
                {digit && <span style={{ '--digit': rolled ? Number(ch) : 0, '--place': text.length - i }}>{Array.from('0123456789', (n) => <b key={n}>{n}</b>)}</span>}
              </span>
            ) : <span key={text.length - i} class={ch === '$' ? 'jackpot-dollar' : 'jackpot-comma'}>{ch}</span>;
          })}
        </span>
        {known && rolled && <span key={amount} class="jackpot-flash" />}
      </span>
    </span>
  );
}
