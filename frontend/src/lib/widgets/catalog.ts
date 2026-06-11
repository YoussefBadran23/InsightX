// ─────────────────────────────────────────────────────────────────────────────
// Widget catalog — the single source of truth for the dashboard.
//
// Every analytics module in docs/analytics-spec.md has exactly one entry here.
// Phase 3 renders each entry as a placeholder (see WidgetSkeleton); Phase 4
// replaces placeholders with real charts one module at a time by registering a
// component in REAL_WIDGETS (see WidgetRenderer). Nothing here calls an API, so
// the catalog can never break a render — it is pure display metadata.
// ─────────────────────────────────────────────────────────────────────────────
import {
  DollarSign, ShoppingCart, TrendingUp, Package, Users, Wallet,
  LineChart, UserPlus, ClipboardCheck, Trophy, Percent, Layers, Globe, Tag,
  RotateCcw, Truck, Boxes, AlertTriangle, Crown, UserMinus, ShoppingBasket,
  Sparkles, Grid3x3, Megaphone, Activity, Coins, MessageCircle, Shapes,
  TrendingDown, Smile, Users2, MapPin, PieChart, CalendarClock, FolderTree,
  Award, Scale, type LucideIcon,
} from 'lucide-react';

/** Visual family used to pick a placeholder skeleton + (later) the real chart. */
export type WidgetChartType =
  | 'area' | 'line' | 'stacked-area'
  | 'bar' | 'hbar' | 'pareto'
  | 'donut' | 'pie'
  | 'table' | 'leaderboard'
  | 'heatmap' | 'scatter';

/** SMB build-priority tier from the spec (= default-layout membership). */
export type WidgetTier = 1 | 2 | 3;

/** Used for grouping/filtering in the palette. */
export type WidgetCategory = 'revenue' | 'customers' | 'products' | 'forecast' | 'operations';

/** Column span on the 3-column large-screen grid. */
export type WidgetSpan = 1 | 2 | 3;

export interface Localized { en: string; ar: string }

export interface WidgetDef {
  /** Stable id, lowercase module key (e.g. 'a01'). Used in saved layouts. */
  id: string;
  /** Human module key shown as a chip (e.g. 'A01'). */
  moduleKey: string;
  title: Localized;
  /** One-line business question the widget answers. */
  question: Localized;
  chart: WidgetChartType;
  tier: WidgetTier;
  category: WidgetCategory;
  /** Default width when the widget is added. */
  defaultSpan: WidgetSpan;
  icon: LucideIcon;
  /**
   * analyticsApi.get(type) endpoint, filled in Phase 4 as each module is wired.
   * Only A06 ('geographic') is known today; the rest stay undefined until then.
   */
  analysisType?: string;
}

// ── The 39 modules ───────────────────────────────────────────────────────────
// Order within a tier mirrors docs/analytics-spec.md.
export const WIDGET_CATALOG: WidgetDef[] = [
  // ── Tier 1 — core (default home widgets) ──
  { id: 'a01', moduleKey: 'A01', chart: 'area',         tier: 1, category: 'revenue',    defaultSpan: 2, icon: DollarSign,
    title: { en: 'Revenue Summary',        ar: 'ملخص الإيرادات' },
    question: { en: 'How much are we making, and when?',          ar: 'كم نحقق من إيرادات، ومتى؟' } },
  { id: 'a08', moduleKey: 'A08', chart: 'line',         tier: 1, category: 'revenue',    defaultSpan: 1, icon: ShoppingCart,
    title: { en: 'Average Order Value',    ar: 'متوسط قيمة الطلب' },
    question: { en: 'Are baskets getting bigger or smaller?',     ar: 'هل تكبر سلال الشراء أم تصغر؟' } },
  { id: 'a13', moduleKey: 'A13', chart: 'bar',          tier: 1, category: 'revenue',    defaultSpan: 1, icon: TrendingUp,
    title: { en: 'Growth Rates',           ar: 'معدلات النمو' },
    question: { en: 'Are we growing month over month?',           ar: 'هل ننمو شهرًا بعد شهر؟' } },
  { id: 'a09', moduleKey: 'A09', chart: 'hbar',         tier: 1, category: 'products',   defaultSpan: 1, icon: Package,
    title: { en: 'Top Products',           ar: 'أفضل المنتجات' },
    question: { en: 'What sells best?',                            ar: 'ما الأكثر مبيعًا؟' } },
  { id: 'a02', moduleKey: 'A02', chart: 'bar',          tier: 1, category: 'customers',  defaultSpan: 2, icon: Users,
    title: { en: 'RFM Scoring',            ar: 'تقييم RFM' },
    question: { en: 'Who are my best and at-risk customers?',     ar: 'من هم أفضل عملائي والمعرضون للخطر؟' } },
  { id: 'a10', moduleKey: 'A10', chart: 'bar',          tier: 1, category: 'customers',  defaultSpan: 1, icon: Wallet,
    title: { en: 'Customer Lifetime Value', ar: 'القيمة الدائمة للعميل' },
    question: { en: 'What is a customer worth?',                  ar: 'كم تساوي قيمة العميل؟' } },
  { id: 'a15', moduleKey: 'A15', chart: 'line',         tier: 1, category: 'forecast',   defaultSpan: 2, icon: LineChart,
    title: { en: 'Revenue Forecast',       ar: 'توقع الإيرادات' },
    question: { en: 'What will revenue be over the next 30–90 days?', ar: 'كم ستكون الإيرادات خلال 30–90 يومًا القادمة؟' } },
  { id: 'c04', moduleKey: 'C04', chart: 'stacked-area', tier: 1, category: 'customers',  defaultSpan: 1, icon: UserPlus,
    title: { en: 'New vs Returning',       ar: 'عملاء جدد مقابل عائدين' },
    question: { en: 'Am I acquiring or retaining?',               ar: 'هل أكتسب عملاء أم أحافظ عليهم؟' } },
  { id: 'a11', moduleKey: 'A11', chart: 'donut',        tier: 1, category: 'operations', defaultSpan: 1, icon: ClipboardCheck,
    title: { en: 'Order Status',           ar: 'حالة الطلبات' },
    question: { en: 'How healthy is fulfillment?',                ar: 'ما مدى سلامة عملية التنفيذ؟' } },
  { id: 'p01', moduleKey: 'P01', chart: 'leaderboard',  tier: 1, category: 'products',   defaultSpan: 1, icon: Trophy,
    title: { en: 'Product Ranking',        ar: 'ترتيب المنتجات' },
    question: { en: 'Best and worst products?',                   ar: 'أفضل وأسوأ المنتجات؟' } },

  // ── Tier 2 — operational ──
  { id: 'a04', moduleKey: 'A04', chart: 'bar',          tier: 2, category: 'revenue',    defaultSpan: 1, icon: Percent,
    title: { en: 'Gross Margin',           ar: 'هامش الربح الإجمالي' },
    question: { en: 'Are we actually profitable?',                ar: 'هل نحن مربحون فعلًا؟' } },
  { id: 'a07', moduleKey: 'A07', chart: 'pareto',       tier: 2, category: 'products',   defaultSpan: 1, icon: Layers,
    title: { en: 'ABC Classification',     ar: 'تصنيف ABC' },
    question: { en: 'Which products drive 80% of revenue?',       ar: 'أي المنتجات تحقق 80% من الإيرادات؟' } },
  { id: 'a06', moduleKey: 'A06', chart: 'bar',          tier: 2, category: 'revenue',    defaultSpan: 1, icon: Globe, analysisType: 'geographic',
    title: { en: 'Geographic Revenue',     ar: 'الإيرادات الجغرافية' },
    question: { en: 'Where does revenue come from?',              ar: 'من أين تأتي الإيرادات؟' } },
  { id: 'a12', moduleKey: 'A12', chart: 'bar',          tier: 2, category: 'revenue',    defaultSpan: 1, icon: Tag,
    title: { en: 'Discount Impact',        ar: 'أثر الخصومات' },
    question: { en: 'Do discounts pay off?',                      ar: 'هل تؤتي الخصومات ثمارها؟' } },
  { id: 'a21', moduleKey: 'A21', chart: 'bar',          tier: 2, category: 'operations', defaultSpan: 1, icon: RotateCcw,
    title: { en: 'Return Rate',            ar: 'معدل المرتجعات' },
    question: { en: "What's getting returned?",                   ar: 'ما الذي يتم إرجاعه؟' } },
  { id: 'a22', moduleKey: 'A22', chart: 'bar',          tier: 2, category: 'operations', defaultSpan: 1, icon: Truck,
    title: { en: 'Fulfillment SLA',        ar: 'اتفاقية مستوى الخدمة' },
    question: { en: 'Are we delivering on time?',                 ar: 'هل نسلّم في الوقت المحدد؟' } },
  { id: 'p05', moduleKey: 'P05', chart: 'bar',          tier: 2, category: 'products',   defaultSpan: 1, icon: Boxes,
    title: { en: 'Stock Health',           ar: 'صحة المخزون' },
    question: { en: 'What needs reordering?',                     ar: 'ما الذي يحتاج إعادة طلب؟' } },
  { id: 'a25', moduleKey: 'A25', chart: 'bar',          tier: 2, category: 'products',   defaultSpan: 1, icon: AlertTriangle,
    title: { en: 'Stockout Risk',          ar: 'مخاطر نفاد المخزون' },
    question: { en: 'What runs out next?',                        ar: 'ما الذي سينفد تاليًا؟' } },
  { id: 'c02', moduleKey: 'C02', chart: 'leaderboard',  tier: 2, category: 'customers',  defaultSpan: 1, icon: Crown,
    title: { en: 'Top Customers',          ar: 'أفضل العملاء' },
    question: { en: 'Who spends the most?',                       ar: 'من ينفق أكثر؟' } },
  { id: 'a20', moduleKey: 'A20', chart: 'bar',          tier: 2, category: 'customers',  defaultSpan: 1, icon: UserMinus,
    title: { en: 'Churn Prediction',       ar: 'توقع فقدان العملاء' },
    question: { en: "Who's about to leave?",                      ar: 'من على وشك المغادرة؟' } },

  // ── Tier 3 — advanced / ML / niche ──
  { id: 'a03', moduleKey: 'A03', chart: 'bar',          tier: 3, category: 'products',   defaultSpan: 1, icon: ShoppingBasket,
    title: { en: 'Market Basket',          ar: 'تحليل سلة السوق' },
    question: { en: "What's bought together?",                    ar: 'ما الذي يُشترى معًا؟' } },
  { id: 'a24', moduleKey: 'A24', chart: 'leaderboard',  tier: 3, category: 'products',   defaultSpan: 1, icon: Sparkles,
    title: { en: 'Basket Recommendations', ar: 'توصيات السلة' },
    question: { en: 'What should we recommend?',                  ar: 'بماذا نوصي؟' } },
  { id: 'a05', moduleKey: 'A05', chart: 'heatmap',      tier: 3, category: 'customers',  defaultSpan: 2, icon: Grid3x3,
    title: { en: 'Cohort Retention',       ar: 'احتفاظ الأفواج' },
    question: { en: 'Do customers come back?',                    ar: 'هل يعود العملاء؟' } },
  { id: 'a14', moduleKey: 'A14', chart: 'bar',          tier: 3, category: 'customers',  defaultSpan: 1, icon: Megaphone,
    title: { en: 'Acquisition Channel',    ar: 'قنوات الاكتساب' },
    question: { en: 'Which channel is best?',                     ar: 'أي قناة هي الأفضل؟' } },
  { id: 'a16', moduleKey: 'A16', chart: 'line',         tier: 3, category: 'revenue',    defaultSpan: 1, icon: Activity,
    title: { en: 'Anomaly Detection',      ar: 'كشف الشذوذ' },
    question: { en: 'Any unusual days?',                          ar: 'هل توجد أيام غير اعتيادية؟' } },
  { id: 'a17', moduleKey: 'A17', chart: 'bar',          tier: 3, category: 'customers',  defaultSpan: 1, icon: Coins,
    title: { en: 'CLV Prediction',         ar: 'توقع القيمة الدائمة' },
    question: { en: 'Predicted future customer value?',           ar: 'ما القيمة المستقبلية المتوقعة للعميل؟' } },
  { id: 'a18', moduleKey: 'A18', chart: 'donut',        tier: 3, category: 'customers',  defaultSpan: 1, icon: MessageCircle,
    title: { en: 'Sentiment Analysis',     ar: 'تحليل المشاعر' },
    question: { en: 'How do customers feel?',                     ar: 'كيف يشعر العملاء؟' } },
  { id: 'a19', moduleKey: 'A19', chart: 'scatter',      tier: 3, category: 'customers',  defaultSpan: 1, icon: Shapes,
    title: { en: 'Customer Segmentation',  ar: 'تقسيم العملاء' },
    question: { en: 'What natural customer groups exist?',        ar: 'ما المجموعات الطبيعية للعملاء؟' } },
  { id: 'a23', moduleKey: 'A23', chart: 'bar',          tier: 3, category: 'products',   defaultSpan: 1, icon: TrendingDown,
    title: { en: 'Product Lifecycle',      ar: 'دورة حياة المنتج' },
    question: { en: 'Which products are declining?',              ar: 'أي المنتجات في تراجع؟' } },
  { id: 'a26', moduleKey: 'A26', chart: 'scatter',      tier: 3, category: 'customers',  defaultSpan: 1, icon: Smile,
    title: { en: 'Sentiment × LTV',        ar: 'المشاعر × القيمة الدائمة' },
    question: { en: 'Do happy customers spend more?',             ar: 'هل ينفق العملاء السعداء أكثر؟' } },
  { id: 'c01', moduleKey: 'C01', chart: 'donut',        tier: 3, category: 'customers',  defaultSpan: 1, icon: Users2,
    title: { en: 'Demographics',           ar: 'التركيبة السكانية' },
    question: { en: 'Who are my customers?',                      ar: 'من هم عملائي؟' } },
  { id: 'c03', moduleKey: 'C03', chart: 'bar',          tier: 3, category: 'customers',  defaultSpan: 1, icon: MapPin,
    title: { en: 'Geo Distribution',       ar: 'التوزيع الجغرافي' },
    question: { en: 'Where are customers located?',               ar: 'أين يقع العملاء؟' } },
  { id: 'c05', moduleKey: 'C05', chart: 'pie',          tier: 3, category: 'customers',  defaultSpan: 1, icon: PieChart,
    title: { en: 'Segment Breakdown',      ar: 'توزيع الشرائح' },
    question: { en: 'What is the segment mix?',                   ar: 'ما توزيع شرائح العملاء؟' } },
  { id: 'c06', moduleKey: 'C06', chart: 'bar',          tier: 3, category: 'customers',  defaultSpan: 1, icon: CalendarClock,
    title: { en: 'Activity Timeline',      ar: 'الجدول الزمني للنشاط' },
    question: { en: 'What is the purchase cadence?',              ar: 'ما وتيرة الشراء؟' } },
  { id: 'p02', moduleKey: 'P02', chart: 'bar',          tier: 3, category: 'products',   defaultSpan: 1, icon: FolderTree,
    title: { en: 'Category Performance',   ar: 'أداء الفئات' },
    question: { en: 'Which categories perform best?',             ar: 'أي الفئات أفضل أداءً؟' } },
  { id: 'p03', moduleKey: 'P03', chart: 'bar',          tier: 3, category: 'products',   defaultSpan: 1, icon: Award,
    title: { en: 'Brand Performance',      ar: 'أداء العلامات التجارية' },
    question: { en: 'Which brands perform best?',                 ar: 'أي العلامات التجارية أفضل أداءً؟' } },
  { id: 'p04', moduleKey: 'P04', chart: 'line',         tier: 3, category: 'products',   defaultSpan: 2, icon: LineChart,
    title: { en: 'Product Sales Trend',    ar: 'اتجاه مبيعات المنتجات' },
    question: { en: 'How is each product trending?',              ar: 'كيف يتجه كل منتج؟' } },
  { id: 'p06', moduleKey: 'P06', chart: 'heatmap',      tier: 3, category: 'operations', defaultSpan: 2, icon: Grid3x3,
    title: { en: 'Return Heatmap',         ar: 'الخريطة الحرارية للمرتجعات' },
    question: { en: 'Where do returns cluster?',                  ar: 'أين تتركز المرتجعات؟' } },
  { id: 'p07', moduleKey: 'P07', chart: 'scatter',      tier: 3, category: 'products',   defaultSpan: 1, icon: Scale,
    title: { en: 'Price vs Volume',        ar: 'السعر مقابل الكمية' },
    question: { en: 'How sensitive is volume to price?',          ar: 'ما مدى حساسية الكمية للسعر؟' } },
];

/** O(1) lookup by id. */
export const WIDGET_MAP: Record<string, WidgetDef> = Object.fromEntries(
  WIDGET_CATALOG.map((w) => [w.id, w]),
);

/** A saved layout entry: which widget, and how wide. */
export interface LayoutItem { id: string; span: WidgetSpan }

/**
 * Default home layout = the Tier-1 widgets, in spec order, summing to a tidy
 * 12 column-units (4 full rows on the 3-column large grid).
 */
export const DEFAULT_LAYOUT: LayoutItem[] = [
  { id: 'a01', span: 2 },
  { id: 'a13', span: 1 },
  { id: 'a08', span: 1 },
  { id: 'a15', span: 2 },
  { id: 'a11', span: 1 },
  { id: 'a09', span: 1 },
  { id: 'p01', span: 1 },
  { id: 'a02', span: 1 },
  { id: 'a10', span: 1 },
  { id: 'c04', span: 1 },
];

export const TIER_LABEL: Record<WidgetTier, Localized> = {
  1: { en: 'Core',        ar: 'أساسي' },
  2: { en: 'Operational', ar: 'تشغيلي' },
  3: { en: 'Advanced',    ar: 'متقدم' },
};

/** Pick the localized string for the active language (Arabic falls back to EN). */
export function loc(value: Localized, language: 'en' | 'ar'): string {
  return value[language] || value.en;
}
