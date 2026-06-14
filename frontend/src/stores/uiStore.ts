// Zustand store for global UI state: theme + language
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { authApi } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';

export type Theme = 'light' | 'dark';
export type Language = 'en' | 'ar';

interface UiState {
  theme: Theme;
  language: Language;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  setLanguage: (lang: Language) => void;
}

// Apply theme class to <html> element
export function applyTheme(theme: Theme) {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  if (theme === 'dark') {
    html.classList.add('dark');
    html.classList.remove('light');
  } else {
    html.classList.remove('dark');
    html.classList.add('light');
  }
}

// Apply language/direction to <html> element
export function applyLanguage(lang: Language) {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang;
  // Keep layout LTR regardless of language — only the text switches to Arabic.
  document.documentElement.dir = 'ltr';
}

// Helper to write/clear language cookie
const setLangCookie = (lang: string) => {
  if (typeof document === 'undefined') return;
  document.cookie = `insightx_lang=${lang}; path=/; max-age=31536000; SameSite=Lax`;
};

export const useUiStore = create<UiState>()(
  persist(
    (set, get) => ({
      theme: 'light',
      language: 'en',

      setTheme: (theme) => {
        set({ theme });
        applyTheme(theme);
        // Sync to backend only if authenticated
        const { isAuthenticated } = useAuthStore.getState();
        if (isAuthenticated) {
          authApi.updateMe({ preferred_theme: theme }).catch(() => { /* ignore */ });
        }
      },

      toggleTheme: () => {
        const next = get().theme === 'light' ? 'dark' : 'light';
        set({ theme: next });
        applyTheme(next);
        const { isAuthenticated } = useAuthStore.getState();
        if (isAuthenticated) {
          authApi.updateMe({ preferred_theme: next }).catch(() => { /* ignore */ });
        }
      },

      setLanguage: (language) => {
        set({ language });
        applyLanguage(language);
        setLangCookie(language);
        const { isAuthenticated } = useAuthStore.getState();
        if (isAuthenticated) {
          authApi.updateMe({ preferred_language: language }).catch(() => { /* ignore */ });
        }
      },
    }),
    {
      name: 'insightx-ui',
      // Only persist these fields to localStorage
      partialize: (state) => ({ theme: state.theme, language: state.language }),
      // Defer hydration to Providers' mount effect: the server renders with
      // the defaults ('light'/'en'), so the client's hydration render must
      // use them too or React reports a text mismatch (e.g. Arabic labels).
      // The visible theme is unaffected — the anti-FOUC script in layout.tsx
      // sets the <html> class from localStorage before first paint.
      skipHydration: true,
    }
  )
);
