import { useCallback, useEffect, useState } from 'preact/hooks';
import { type Bets, type BubblePlayer, type BubbleView, betTotal } from '../../shared/bubble.ts';
import { BUYBACK_BELOW } from '../../shared/buyback.ts';
import { BuybackPrompt } from '../components/Buyback.tsx';
import { ChatButton, NameIcon, ReactButton, Reactions } from '../components/Emoji.tsx';
import { askForBuyback } from '../components/EntryGames.tsx';
import { TopbarBank } from '../components/TopbarBank.tsx';
import { Machine } from '../components/bubble/Machine.tsx';
import { money } from '../format.ts';
import type { Connection } from '../net.ts';

export function BubblePlay({ table, conn, onSpinning }: { table: BubbleView; conn: Connection; onSpinning?: (spinning: boolean) => void }) {
  const me = table.players.find((p) => p.id === conn.playerId);
  const [watch, setWatch] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [rolling, setRolling] = useState(false);
  // Kept the same between draws: the machine reports again whenever it changes.
  const spin = useCallback((on: boolean) => { setRolling(on); onSpinning?.(on); }, [onSpinning]);
  useEffect(() => setPending(false), [me?.serial, conn.error, conn.status]);
  if (!me) return <p class="dock-note">You've left your seat.</p>;
  const player = table.players.find((p) => p.id === watch) ?? me;
  const react = (emoji: string) => conn.send({ t: 'react', emoji });
  const play = (bets: Bets) => {
    if (pending || conn.status !== 'open') return;
    setPending(true);
    conn.send({ t: 'bubble', bets, serial: me.serial });
  };
  return (
    <Machine key={player.id} player={player} play={player === me ? play : undefined} onSpinning={player === me ? spin : undefined}
      pending={pending || conn.status !== 'open'}
      corners={[<ChatButton key="chat" onSay={react} />, <ReactButton key="react" onReact={react} />]}>
      {table.players.length > 1 && (
        <div class="bub-friends" aria-label="Choose a machine to watch">
          {table.players.map((p) => (
            <button key={p.id} type="button" aria-pressed={player === p} onClick={() => setWatch(p.id)}>
              <NameIcon emoji={p.emoji} />{p === me ? 'My machine' : p.name}
              {!p.connected ? ' (away)' : p !== player && p.point ? ` (point ${p.point})` : ''}
            </button>
          ))}
        </div>
      )}
      {player === me && me.bank < BUYBACK_BELOW && !betTotal(me.bets) && <BuybackPrompt onAsk={askForBuyback} hold={pending || rolling} />}
      {table.players.map((p) => <Reactions key={p.id} list={conn.reactions} playerId={p.id} label={p === me ? 'You' : p.name} />)}
    </Machine>
  );
}

/** Your bankroll in the top bar, as it was before the roll while your dice are still in the air. */
export function BubbleBank({ me, net, spinning }: { me: BubblePlayer; net?: number; spinning?: boolean }) {
  const roll = spinning ? me.last : null;
  const felt = betTotal(roll ? roll.before.bets : me.bets);
  return (
    <TopbarBank net={net === undefined ? undefined : net - (roll?.net ?? 0)}>
      <span class="topbar-label">Bankroll</span>
      <span class="topbar-value">
        {money(me.bank - (roll ? roll.back + (roll.reward ?? 0) : 0))}
        {felt > 0 && <span class="topbar-felt"> + {money(felt)} on felt</span>}
      </span>
    </TopbarBank>
  );
}
