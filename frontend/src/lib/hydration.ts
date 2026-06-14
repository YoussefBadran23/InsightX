'use client';

/**
 * Hydration helpers.
 *
 * The server renders with the zustand stores' DEFAULT state (no user → USD,
 * language 'en') because localStorage doesn't exist there. If the first
 * client render reads the persisted (real) state instead, React throws
 * "Text content does not match server-rendered HTML".
 *
 * Rule: anything in SSR-visible markup that depends on persisted store state
 * must render the default during the hydration pass and the real value after.
 */

import { useSyncExternalStore } from 'react';

const emptySubscribe = () => () => {};

/**
 * False during SSR and the hydration render, true immediately after.
 * Built on useSyncExternalStore so React itself schedules the post-hydration
 * re-render — no effects or manual state needed in consumers.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,   // client snapshot
    () => false,  // server snapshot (also used for the hydration render)
  );
}

// Module-level latch for NON-hook consumers (plain functions called during
// render, e.g. formatMoney). Providers flips it in its mount effect, which
// runs after the hydration render commits — so the hydration pass always
// sees `false` and matches the server output.
let hydrated = false;

export function isHydrated(): boolean {
  return hydrated;
}

export function markHydrated(): void {
  hydrated = true;
}
