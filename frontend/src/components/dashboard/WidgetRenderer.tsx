'use client';
// ─────────────────────────────────────────────────────────────────────────────
// WidgetRenderer — the Phase 3 → Phase 4 seam.
//
// Today every widget renders a WidgetSkeleton placeholder. In Phase 4 we register
// real chart components in REAL_WIDGETS one module at a time (starting A01); each
// gets the same `{ widget }` prop. Every real body is wrapped in an error boundary
// so a single misbehaving module can never take the whole dashboard down — it
// degrades to a small "retry" card instead.
// ─────────────────────────────────────────────────────────────────────────────
import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
import { t } from '@/lib/i18n';
import { WidgetSkeleton } from './WidgetSkeleton';
import { A01RevenueSummary } from './widgets/A01RevenueSummary';
import { A02RfmScoring } from './widgets/A02RfmScoring';
import { A03MarketBasket } from './widgets/A03MarketBasket';
import { A04GrossMargin } from './widgets/A04GrossMargin';
import { A05CohortRetention } from './widgets/A05CohortRetention';
import { A06GeographicRevenue } from './widgets/A06GeographicRevenue';
import { A07AbcClassification } from './widgets/A07AbcClassification';
import { A08AverageOrderValue } from './widgets/A08AverageOrderValue';
import { A09TopProducts } from './widgets/A09TopProducts';
import { A10CustomerLifetimeValue } from './widgets/A10CustomerLifetimeValue';
import { A11OrderStatus } from './widgets/A11OrderStatus';
import { A12DiscountImpact } from './widgets/A12DiscountImpact';
import { A13GrowthRates } from './widgets/A13GrowthRates';
import { A14AcquisitionChannel } from './widgets/A14AcquisitionChannel';
import { A15RevenueForecast } from './widgets/A15RevenueForecast';
import { A16AnomalyDetection } from './widgets/A16AnomalyDetection';
import { A17CLVPrediction } from './widgets/A17CLVPrediction';
import { A18SentimentAnalysis } from './widgets/A18SentimentAnalysis';
import { A19CustomerSegmentation } from './widgets/A19CustomerSegmentation';
import { A20ChurnPrediction } from './widgets/A20ChurnPrediction';
import A21ReturnRate from './widgets/A21ReturnRate';
import A22FulfillmentSla from './widgets/A22FulfillmentSla';
import A23ProductLifecycle from './widgets/A23ProductLifecycle';
import A24BasketRecommendations from './widgets/A24BasketRecommendations';
import A25StockoutRisk from './widgets/A25StockoutRisk';
import A26SentimentLtv from './widgets/A26SentimentLtv';

import C01Demographics from './widgets/C01Demographics';
import C02TopCustomers from './widgets/C02TopCustomers';
import C03GeoDistribution from './widgets/C03GeoDistribution';
import C04NewVsReturning from './widgets/C04NewVsReturning';
import C05SegmentBreakdown from './widgets/C05SegmentBreakdown';
import C06ActivityTimeline from './widgets/C06ActivityTimeline';

import P01ProductRanking from './widgets/P01ProductRanking';
import P02CategoryPerformance from './widgets/P02CategoryPerformance';
import P03BrandPerformance from './widgets/P03BrandPerformance';
import P04ProductSalesTrend from './widgets/P04ProductSalesTrend';
import P05StockHealth from './widgets/P05StockHealth';
import P06ReturnHeatmap from './widgets/P06ReturnHeatmap';
import P07PriceVsVolume from './widgets/P07PriceVsVolume';

import type { WidgetDef } from '@/lib/widgets/catalog';

/** Phase-4 registry: map a widget id to its real chart body. Widget bodies read
    their module from the analytics store, so props vary per widget (e.g. compact). */
export const REAL_WIDGETS: Record<string, React.ComponentType<any>> = {
  a01: A01RevenueSummary,
  a02: A02RfmScoring,
  a03: A03MarketBasket,
  a04: A04GrossMargin,
  a05: A05CohortRetention,
  a06: A06GeographicRevenue,
  a07: A07AbcClassification,
  a08: A08AverageOrderValue,
  a09: A09TopProducts,
  a10: A10CustomerLifetimeValue,
  a11: A11OrderStatus,
  a12: A12DiscountImpact,
  a13: A13GrowthRates,
  a14: A14AcquisitionChannel,
  a15: A15RevenueForecast,
  a16: A16AnomalyDetection,
  a17: A17CLVPrediction,
  a18: A18SentimentAnalysis,
  a19: A19CustomerSegmentation,
  a20: A20ChurnPrediction,
  a21: A21ReturnRate,
  a22: A22FulfillmentSla,
  a23: A23ProductLifecycle,
  a24: A24BasketRecommendations,
  a25: A25StockoutRisk,
  a26: A26SentimentLtv,
  c01: C01Demographics,
  c02: C02TopCustomers,
  c03: C03GeoDistribution,
  c04: C04NewVsReturning,
  c05: C05SegmentBreakdown,
  c06: C06ActivityTimeline,
  p01: P01ProductRanking,
  p02: P02CategoryPerformance,
  p03: P03BrandPerformance,
  p04: P04ProductSalesTrend,
  p05: P05StockHealth,
  p06: P06ReturnHeatmap,
  p07: P07PriceVsVolume,
};

/** True once a module has a real chart wired up (drops the "Sample" badge). */
export function isWidgetReal(id: string): boolean {
  return Boolean(REAL_WIDGETS[id]);
}

interface BoundaryProps {
  resetKey: unknown;
  fallback: (reset: () => void) => React.ReactNode;
  children: React.ReactNode;
}

class WidgetErrorBoundary extends React.Component<BoundaryProps, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidUpdate(prev: BoundaryProps) {
    // Auto-recover when the layout changes (widget removed, resized, re-added).
    if (prev.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) return this.props.fallback(() => this.setState({ hasError: false }));
    return this.props.children;
  }
}

export function WidgetRenderer({ widget }: { widget: WidgetDef }) {
  const language = useUiStore((s) => s.language);
  const data = useAnalyticsStore((s) => s.modules[widget.id]);
  const Real = REAL_WIDGETS[widget.id];

  // Phase 3: no real body registered OR data missing → render the unbreakable placeholder.
  if (!Real || !data) return <WidgetSkeleton chart={widget.chart} />;

  return (
    <WidgetErrorBoundary
      resetKey={widget.id}
      fallback={(reset) => (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-center">
          <AlertTriangle className="h-6 w-6 text-amber-500" />
          <p className="text-sm text-slate-500 dark:text-slate-400">{t('dash_widgetFailed', language)}</p>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            <RotateCcw className="h-3.5 w-3.5" /> {t('dash_retry', language)}
          </button>
        </div>
      )}
    >
      <Real widget={widget} />
    </WidgetErrorBoundary>
  );
}

export default WidgetRenderer;
