import { useEffect, useState } from 'preact/hooks';
import { type BetId, type Bets, type UltimatePlayerView, type UltimateView, addChip, betsProblem, clearSpot } from '../../shared/ultimate.ts';
import { askForBuyback } from '../components/EntryGames.tsx';
import { TopbarBank } from '../components/TopbarBank.tsx';
import { type Placing, UltimateDock } from '../components/ultimate/UltimateDock.tsx';
import { UltimateTable } from '../components/ultimate/UltimateTable.tsx';
import { money } from '../format.ts';
import type { Connection } from '../net.ts';
import { playBetChange, playChip, useUltimateSounds } from '../sound.ts';

/**
 * Ultimate Poker's parts of the casino shell (src/main.tsx): the table and its dock, and your
 * bankroll in the top bar.
 */

const same = (a: Bets, b: Bets) => (a.ante ?? 0) === (b.ante ?? 0) && (a.trips ?? 0) === (b.trips ?? 0);

/**
 * Your Ante and Trips as you place them, as at baccarat. Each change goes to the server whole and
 * shows at once; once the server's view agrees, it takes over again. A refused change, or the
 * deal, drops what was pending. Undo steps back through this hand's changes.
 */
function useMyBets(view: UltimateView, me: UltimatePlayerView | undefined, conn: Connection) {
  const [draft, setDraft] = useState<Bets | null>(null);
  const [history, setHistory] = useState<Bets[]>([]);
  const server = me?.bets ?? {};
  useEffect(() => {
    if (view.phase !== 'betting') {
      setDraft(null);
      setHistory([]);
    } else if (draft && same(draft, server)) setDraft(null);
  }, [view]);
  useEffect(() => {
    if (conn.error) setDraft(null);
  }, [conn.error]);

  const shown = draft ?? server;
  const send = (bets: Bets) => conn.send({ t: 'ultimate', move: { kind: 'bets', bets } });
  const put = (next: Bets) => {
    playBetChange(shown as Record<string, number>, next as Record<string, number>);
    setDraft(next);
    send(next);
  };
  const change = (next: Bets) => {
    if (!me || view.phase !== 'betting' || same(next, shown)) return;
    // A change the server will refuse isn't shown: it's sent as it is, and the server's answer
    // says why, in the usual toast.
    if (betsProblem(next, me.bank)) return send(next);
    setHistory((h) => [...h.slice(-50), shown]);
    put(next);
  };
  const undo = history.length
    ? () => {
        setHistory(history.slice(0, -1));
        put(history[history.length - 1]);
      }
    : null;
  return { shown, change, undo };
}

/** The table and its dock, or a note while you wait for a seat or after you've left it. */
export function UltimatePlay({ table, conn }: { table: UltimateView; conn: Connection }) {
  useUltimateSounds(table, conn.playerId);
  const me = table.players.find((p) => p.id === conn.playerId);
  const [placing, setPlacing] = useState<Placing>(5);
  const { shown, change, undo } = useMyBets(table, me, conn);
  const betting = table.phase === 'betting';
  const canBet = !!me && betting && !me.ready;

  return (
    <>
      <UltimateTable
        view={table}
        me={conn.playerId}
        mine={me && betting ? shown : null}
        onPlace={(bet: BetId) => canBet && change(placing === 'eraser' ? clearSpot(shown, bet) : addChip(shown, bet, placing))}
        canBet={canBet}
        reactions={conn.reactions}
        onReact={me ? (emoji) => conn.send({ t: 'react', emoji }) : undefined}
      />
      {me ? (
        <UltimateDock
          view={table}
          me={me}
          skew={conn.skew}
          bets={betting ? shown : me.bets}
          placing={placing}
          onPlacing={(p) => {
            if (p !== placing) playChip();
            setPlacing(p);
          }}
          onBets={change}
          onUndo={undo}
          onMove={(move) => conn.send({ t: 'ultimate', move })}
          onBuyback={askForBuyback}
        />
      ) : (
        <section class="dock rl-dock">
          <p class="dock-note">
            {table.waiting.some((w) => w.id === conn.playerId) ? "The table's full for this hand. You'll sit down as soon as it ends." : "You've left your seat."}
          </p>
        </section>
      )}
    </>
  );
}

/** Your bankroll in the top bar: your bets are still in it until the deal. */
export function UltimateBank({ me, net }: { me: UltimatePlayerView; net?: number }) {
  return (
    <TopbarBank net={net}>
      <span class="topbar-label">Bankroll</span>
      <span class="topbar-value">{money(me.bank)}</span>
    </TopbarBank>
  );
}
