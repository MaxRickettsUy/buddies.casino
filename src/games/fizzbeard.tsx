import { useCallback, useEffect, useState } from 'preact/hooks';
import { BUYBACK_BELOW } from '../../shared/buyback.ts';
import type { FizzPlayer, FizzbeardView } from '../../shared/fizzbeard.ts';
import { BuybackPrompt } from '../components/Buyback.tsx';
import { askForBuyback } from '../components/EntryGames.tsx';
import { ChatButton, NameIcon, ReactButton, Reactions } from '../components/Emoji.tsx';
import { TopbarBank } from '../components/TopbarBank.tsx';
import { Machine } from '../components/fizzbeard/Machine.tsx';
import type { Connection } from '../net.ts';
import { money } from '../format.ts';

export function FizzbeardPlay({ table, conn, onSpinning }: { table: FizzbeardView; conn: Connection; onSpinning?: (spinning: boolean) => void }) {
  const me = table.players.find(p => p.id === conn.playerId);
  const [watch, setWatch] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [spinning, setSpinning] = useState(false);
  // Kept the same between draws: the machine reports again whenever it changes.
  const spin = useCallback(
    (on: boolean) => {
      setSpinning(on);
      onSpinning?.(on);
    },
    [onSpinning],
  );
  useEffect(() => setPending(false), [me?.serial, conn.error, conn.status]);
  if (!me) return <p class="dock-note">You’ve left your seat.</p>;
  const player = table.players.find(p => p.id === watch) ?? me;
  const react = (emoji: string) => conn.send({ t: 'react', emoji });
  const play = (bet: number) => {
    if (pending || conn.status !== 'open') return;
    setPending(true);
    conn.send({ t: 'fizzbeard', bet, free: !!me.bonus, serial: me.serial });
  };
  return (
    <Machine key={player.id} player={player} jackpot={table.jackpot} play={player === me ? play : undefined}
      onSpinning={player === me ? spin : undefined}
      pending={pending || conn.status !== 'open'}
      corners={[<ChatButton key="chat" onSay={react} />, <ReactButton key="react" onReact={react} />]}>
      {table.players.length > 1 && (
        <div class="fz-friends" aria-label="Choose a machine to watch">
          {table.players.map(p => (
            <button key={p.id} aria-pressed={player === p} onClick={() => setWatch(p.id)}>
              <NameIcon emoji={p.emoji} />{p === me ? 'My machine' : p.name}
              {!p.connected ? ' (away)' : p === player ? '' : p.bonus ? ' (' + p.bonus.left + ' free)' : p.last && p.last.total > p.last.bet ? ' (' + money(p.last.total) + ')' : ''}
            </button>
          ))}
        </div>
      )}
      {player === me && me.bank < BUYBACK_BELOW && !me.bonus && <BuybackPrompt onAsk={askForBuyback} hold={pending || spinning} />}
      {table.players.map(p => <Reactions key={p.id} list={conn.reactions} playerId={p.id} label={p === me ? 'You' : p.name} />)}
    </Machine>
  );
}

/** Your bankroll in the top bar; holds the pre-payout balance while your reels are still spinning. */
export function FizzbeardBank({ me, net, spinning }: { me: FizzPlayer; net?: number; spinning?: boolean }) {
  const hidden = spinning && me.last ? me.last.paid : 0;
  return (
    <TopbarBank net={net === undefined ? undefined : net - hidden}>
      <span class="topbar-label">Bankroll</span>
      <span class="topbar-value">{money(me.bank - hidden)}</span>
    </TopbarBank>
  );
}
