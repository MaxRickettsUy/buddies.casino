import { useEffect, useRef, useState } from 'preact/hooks';
import { claim, release, whenFree } from '../dialogs.ts';
import { type InstallWay, install, useInstallWay } from '../install.ts';
import { useNavigate } from '../nav.ts';
import { fullScreenShown, markFullScreenShown, secretsShown, useAccount } from '../net.ts';

/**
 * Telling people the game can go on their home screen, where it runs full screen. Shown in the
 * lobby once on each phone or tablet, when it's its turn among the pop-ups (src/dialogs.ts), and
 * again from the lobby's footer (FullScreenLink), which computers that can install it have too.
 * `?fullscreen` in the address shows it again.
 */

let onOpen: (() => void) | null = null;

/** `offer`: whether to bring it up unasked. Not on an invite, or on the way back to your table. */
export function FullScreen({ offer }: { offer: boolean }) {
  const way = useInstallWay();
  const account = useAccount();
  const go = useNavigate();
  const [show, setShow] = useState(false);
  const shown = useRef(false);
  shown.current = show;

  // A new player has the welcome and the secret tables to get through first: theirs waits for
  // another time. Nobody is told on a computer, where the browser's bars take up little room.
  const phone = matchMedia('(pointer: coarse)').matches;
  const due = offer && way !== null && phone && (!fullScreenShown() || new URLSearchParams(location.search).has('fullscreen'));
  const [veteran] = useState(secretsShown);
  useEffect(() => {
    if (!due || !veteran || shown.current) return;
    return whenFree('fullscreen', () => setShow(true));
  }, [due, veteran]);
  useEffect(() => {
    const open = () => {
      claim('fullscreen');
      setShow(true);
    };
    onOpen = open;
    return () => {
      if (onOpen === open) onOpen = null;
      release('fullscreen');
    };
  }, []);

  if (!show || !way) return null;
  const close = () => {
    markFullScreenShown();
    setShow(false);
    release('fullscreen');
  };
  return (
    <FullScreenCard
      way={way}
      username={account?.username ?? null}
      hasPassword={account?.hasPassword ?? false}
      onClose={close}
      onInstall={() => {
        close();
        install();
      }}
      onPassword={() => {
        close();
        if (go) go('/profile');
        else location.href = '/profile';
      }}
    />
  );
}

/** The way back to it, in the lobby's footer; nothing where the game can't be added, or already is. */
export function FullScreenLink() {
  if (!useInstallWay()) return null;
  return (
    <button type="button" class="link-button" onClick={() => onOpen?.()}>
      Play full screen
    </button>
  );
}

interface CardProps {
  way: NonNullable<InstallWay>;
  username: string | null;
  hasPassword: boolean;
  onClose: () => void;
  onInstall: () => void;
  onPassword: () => void;
}

export function FullScreenCard({ way, username, hasPassword, onClose, onInstall, onPassword }: CardProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  // On an iPhone or iPad the home screen's copy has storage of its own, so it opens logged out.
  const needsPassword = way === 'ios' && username !== null && !hasPassword;

  return (
    <div class="overlay unlock" role="dialog" aria-modal="true" aria-labelledby="fullscreen-title">
      <div class="unlock-card fullscreen-card">
        <img class="fullscreen-icon" src="/icons/icon-192.png" alt="" width={84} height={84} />
        <p class="unlock-kicker">New</p>
        <h2 id="fullscreen-title" class="unlock-title">
          Play full screen
        </h2>
        <p class="unlock-text">
          {way === 'button' ? 'Install the game and it opens in a window of its own, without the browser around it.' : "Add the game to your home screen and it opens without the browser's bars."}
        </p>
        {way === 'ios' && (
          <ol class="fullscreen-steps">
            <li>
              Tap <strong>Share</strong> (look in the browser's menu if you don't see it)
            </li>
            <li>
              Tap <strong>Add to Home Screen</strong> (it may be under View More)
            </li>
            <li>
              Open <strong>buddies</strong> from your home screen{username && hasPassword ? <> and log in as <strong>{username}</strong></> : null}
            </li>
          </ol>
        )}
        {way === 'android' && (
          <ol class="fullscreen-steps">
            <li>Open your browser's menu</li>
            <li>
              Tap <strong>Add to Home screen</strong>, then <strong>Install</strong> if it asks
            </li>
            <li>
              Open <strong>buddies</strong> from your home screen
            </li>
          </ol>
        )}
        {needsPassword && (
          <p class="fullscreen-note">
            Set a password first. The home screen game starts logged out, and your password is how you get {username}'s bankroll back.
          </p>
        )}
        <div class="unlock-actions">
          {needsPassword || way === 'button' ? (
            <>
              <button type="button" class="btn ghost" onClick={onClose}>
                Not now
              </button>
              <button type="button" class="btn primary" onClick={needsPassword ? onPassword : onInstall} autoFocus>
                {needsPassword ? 'Set a password' : 'Install'}
              </button>
            </>
          ) : (
            <button type="button" class="btn primary" onClick={onClose} autoFocus>
              Got it
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
