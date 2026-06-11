import { create } from 'zustand';

interface AnalyticsStore {
  /** Map of module_key -> raw JSON data from the backend */
  modules: Record<string, any>;
  
  /** Current job ID being viewed */
  jobId: string | null;
  
  /** Loading state for the dashboard */
  isLoading: boolean;
  
  /** Error message if loading failed */
  error: string | null;

  setModules: (modules: Record<string, any>) => void;
  setJobId: (id: string | null) => void;
  setIsLoading: (isLoading: boolean) => void;
  setError: (error: string | null) => void;
}

export const useAnalyticsStore = create<AnalyticsStore>((set) => ({
  modules: {},
  jobId: null,
  isLoading: true,
  error: null,

  setModules: (modules) => {
    const enhanced = { ...modules };
    // Backend uses 'A01_revenue_summary'.
    // Alias to both lowercase 'a01' (WidgetRenderer lookup) and
    // uppercase 'A01' (WidgetCard moduleKey lookup) so both paths work.
    for (const [key, val] of Object.entries(modules)) {
      const match = key.match(/^([a-zA-Z]\d{2})/);
      if (match) {
        enhanced[match[1].toLowerCase()] = val; // 'a01'
        enhanced[match[1].toUpperCase()] = val; // 'A01' — used by WidgetCard
      }
    }
    set({ modules: enhanced });
  },
  setJobId: (id) => set({ jobId: id }),
  setIsLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),
}));
