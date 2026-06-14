'use client';

/**
 * Providers — client-side initialization layer.
 *
 * Responsibilities:
 *  1. Apply theme class & language dir on mount (prevents FOUC for dynamic changes)
 *  2. Validate the persisted JWT session on first load (fetchMe)
 *  3. Auto-redirect authenticated users from '/' to '/dashboard'
 */

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore, applyTheme, applyLanguage } from '@/stores/uiStore';
import { markHydrated } from '@/lib/hydration';

export function Providers({ children }: { children: React.ReactNode }) {
  const router   = useRouter();
  const pathname = usePathname();

  const { theme, language } = useUiStore();
  const { token, isAuthenticated, fetchMe } = useAuthStore();

  // ── 0. Finish hydration: pull the persisted UI state (uiStore uses
  //   skipHydration so the hydration render matches the server's defaults),
  //   then unlatch hydration-gated formatters like formatMoney. Declared
  //   before the sync effect below so it runs first on mount — rehydrate()
  //   is synchronous for localStorage. ─────────────────────────────────────
  useEffect(() => {
    useUiStore.persist.rehydrate();
    markHydrated();
  }, []);

  // ── 1. Sync theme & language to DOM on mount and when they change ──────────
  useEffect(() => {
    // Read from the store, not the render closure: on mount this runs right
    // after the rehydrate effect above, and the closure values would still
    // be the pre-hydration defaults ('light'/'en') — applying those would
    // flash dark-theme users to light.
    const ui = useUiStore.getState();
    applyTheme(ui.theme);
    applyLanguage(ui.language);
  }, [theme, language]);

  // ── 2. Validate persisted token on mount ──────────────────────────────────
  useEffect(() => {
    const hasValidCookie = typeof document !== 'undefined' && 
      document.cookie.split(';').some(c => c.trim().startsWith('insightx_token=') && c.split('=')[1]?.trim() !== '');

    if (token) {
      if (!hasValidCookie) {
        // Self-heal: Token in localStorage but no valid cookie. 
        // Force a teardown so the user isn't permanently stuck as "authenticated".
        useAuthStore.getState().logout();
      } else if (!isAuthenticated) {
        // Token exists in localStorage and cookie, but Zustand state was reset → re-validate
        fetchMe().catch(() => {});
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── 3. Auto-redirect: if authenticated user lands on '/' send to dashboard ─
  useEffect(() => {
    // Check both isAuthenticated, token, AND the actual cookie. 
    // This prevents stale localStorage (token exists but cookie expired) 
    // from redirecting to /dashboard before fetchMe() gets a 401.
    const hasValidCookie = typeof document !== 'undefined' && 
      document.cookie.split(';').some(c => c.trim().startsWith('insightx_token=') && c.split('=')[1]?.trim() !== '');
      
    if (isAuthenticated && token && hasValidCookie && pathname === '/') {
      router.replace('/dashboard');
    }
  }, [isAuthenticated, token, pathname, router]);

  return <>{children}</>;
}
