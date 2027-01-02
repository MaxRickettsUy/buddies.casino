import { Volume2, VolumeX } from 'lucide-preact';
import { useDealerVoice } from '../settings.ts';
import { useMuted } from '../sound.ts';

/**
 * The blackjack dealer's voice, on or off: a round button beside the dealer. The same switch as
 * Dealer's voice in Settings, except that it also turns sound back on if it's all off, since he
 * can't be heard without it.
 */
export function DealerVolume() {
  const [voice, setVoice] = useDealerVoice();
  const [muted, toggleMute] = useMuted();
  const on = voice && !muted;
  const toggle = () => {
    setVoice(!on);
    if (!on && muted) toggleMute();
  };
  return (
    <button type="button" class={`react-toggle${on ? ' on' : ''}`} onClick={toggle} aria-pressed={on} aria-label="Dealer's voice" title={on ? 'Mute the dealer' : 'Hear the dealer'}>
      {on ? <Volume2 size={20} aria-hidden="true" /> : <VolumeX size={20} aria-hidden="true" />}
    </button>
  );
}
