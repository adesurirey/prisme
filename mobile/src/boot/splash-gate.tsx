/**
 * The boot gate (issue #205): the native splash stays up until the stored
 * reading mode and the Edition cache read have both resolved, so the first
 * visible frame already shows the real state — no Couverture → Exposition
 * flip, no spinner before a cached Edition. A short timeout hides it
 * regardless: a broken storage or a hung read never traps the app.
 */

import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef } from 'react';

import { useEdition } from '@/data/edition';
import { useMode } from '@/mode/mode';

/** The longest the splash may be held, whatever the reads are doing. */
export const SPLASH_TIMEOUT_MS = 2000;

/** Call `hide` once — when `ready` turns true, or when the timeout runs
 *  out, whichever comes first. */
export function useSplashGate(ready: boolean, hide: () => void): void {
  const hidden = useRef(false);
  const hideRef = useRef(hide);
  hideRef.current = hide;

  useEffect(() => {
    const release = () => {
      if (hidden.current) return;
      hidden.current = true;
      hideRef.current();
    };
    if (ready) {
      release();
      return;
    }
    const timer = setTimeout(release, SPLASH_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [ready]);
}

// Keep the splash up past the first render; the gate lets it go. A failure
// (already hidden, hot reload) is harmless.
SplashScreen.preventAutoHideAsync().catch(() => undefined);

function hideSplash() {
  SplashScreen.hideAsync().catch(() => undefined);
}

/** Renders nothing; lives under both providers and releases the splash. */
export function SplashGate() {
  const { ready: modeReady } = useMode();
  const { cacheReady } = useEdition();
  useSplashGate(modeReady && cacheReady, hideSplash);
  return null;
}
