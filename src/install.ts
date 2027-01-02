import { useEffect, useState } from 'preact/hooks';

/**
 * Putting the game on a home screen or dock, where it opens without the browser's bars
 * (public/app.webmanifest). Chrome can do it from a button of ours; on an iPhone or iPad, and in
 * other Android browsers, people have to do it from the browser's own menu, so we can only say how.
 */

/** How this browser adds the game: our own button, or the steps for its menu; null if it can't, or it's done. */
export type InstallWay = 'button' | 'ios' | 'android' | null;

interface Browser {
  userAgent: string;
  maxTouchPoints: number;
  /** Already opened from the home screen or dock. */
  installed: boolean;
  /** Chrome has said it can install the game. */
  canPrompt: boolean;
}

export function installWay({ userAgent: ua, maxTouchPoints, installed, canPrompt }: Browser): InstallWay {
  if (installed) return null;
  if (canPrompt) return 'button';
  // An iPad calls itself a Mac, but no Mac has a touch screen.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1)) {
    // Inside another app (a link opened in Instagram, say) there's no Add to Home Screen.
    return /Safari\//.test(ua) ? 'ios' : null;
  }
  // "; wv" marks the same on Android.
  if (/Android/.test(ua)) return /; wv\)/.test(ua) ? null : 'android';
  return null;
}

/** Chrome's offer to install, kept until it's used. Not in TypeScript's own types, as only Chrome has it. */
interface InstallPrompt extends Event {
  prompt(): Promise<unknown>;
}
let offer: InstallPrompt | null = null;
const watchers = new Set<() => void>();
function setOffer(o: InstallPrompt | null) {
  offer = o;
  for (const f of watchers) f();
}
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    // Chrome would otherwise show a bar of its own on a phone, on top of ours.
    e.preventDefault();
    setOffer(e as InstallPrompt);
  });
  window.addEventListener('appinstalled', () => setOffer(null));
}

const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const way = () => installWay({ userAgent: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints, installed: installed(), canPrompt: offer !== null });

/** How this browser adds the game, kept up to date as Chrome makes its offer. */
export function useInstallWay(): InstallWay {
  const [now, setNow] = useState(way);
  useEffect(() => {
    const f = () => setNow(way());
    watchers.add(f);
    f();
    return () => void watchers.delete(f);
  }, []);
  return now;
}

/** Opens Chrome's own install question. An offer can be used once; Chrome makes another if it's turned down. */
export function install() {
  const o = offer;
  setOffer(null);
  void o?.prompt().catch(() => {
    /* not offered after all; the footer's link comes back with Chrome's next offer */
  });
}
