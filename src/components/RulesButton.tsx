import { CircleHelp } from 'lucide-preact';
import { createContext } from 'preact';
import { useContext } from 'preact/hooks';

/** Opens the game's rules over the whole page, from a button at the table. Null away from a table (previews, stories). */
export const RulesShortcut = createContext<(() => void) | null>(null);

/**
 * How to play: a round button beside the reactions, on the wide table to their left and in your
 * own seat on a phone under them. The slot machines and craps have a labelled one of their own,
 * with their other buttons.
 */
export function RulesButton() {
  const open = useContext(RulesShortcut);
  if (!open) return null;
  return (
    <div class="react-fab rules-fab">
      <button type="button" class="react-toggle" onClick={open} aria-label="How to play" title="How to play">
        <CircleHelp size={20} aria-hidden="true" />
      </button>
    </div>
  );
}
