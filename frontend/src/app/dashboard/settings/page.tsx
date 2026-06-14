'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  LogOut, Settings as SettingsIcon, Sun, Moon, Globe, DollarSign,
  Building2, Upload, Save, Check, X, AlertCircle, Loader2,
  KeyRound, Eye, EyeOff,
} from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { authApi } from '@/lib/api';
import { t, type Locale } from '@/lib/i18n';

// ISO 4217 list — keep short, common currencies that matter for the demo audience.
const CURRENCIES: { code: string; label_en: string; label_ar: string; symbol: string }[] = [
  { code: 'USD', label_en: 'US Dollar',         label_ar: 'دولار أمريكي',       symbol: '$' },
  { code: 'EUR', label_en: 'Euro',              label_ar: 'يورو',             symbol: '€' },
  { code: 'GBP', label_en: 'British Pound',     label_ar: 'جنيه إسترليني',      symbol: '£' },
  { code: 'SAR', label_en: 'Saudi Riyal',       label_ar: 'ريال سعودي',       symbol: 'ر.س' },
  { code: 'AED', label_en: 'UAE Dirham',        label_ar: 'درهم إماراتي',      symbol: 'د.إ' },
  { code: 'EGP', label_en: 'Egyptian Pound',    label_ar: 'جنيه مصري',        symbol: 'ج.م' },
  { code: 'KWD', label_en: 'Kuwaiti Dinar',     label_ar: 'دينار كويتي',       symbol: 'د.ك' },
  { code: 'QAR', label_en: 'Qatari Riyal',      label_ar: 'ريال قطري',        symbol: 'ر.ق' },
  { code: 'BHD', label_en: 'Bahraini Dinar',    label_ar: 'دينار بحريني',      symbol: 'د.ب' },
  { code: 'OMR', label_en: 'Omani Rial',        label_ar: 'ريال عماني',       symbol: 'ر.ع' },
  { code: 'JOD', label_en: 'Jordanian Dinar',   label_ar: 'دينار أردني',       symbol: 'د.أ' },
  { code: 'TRY', label_en: 'Turkish Lira',      label_ar: 'ليرة تركية',       symbol: '₺' },
  { code: 'BRL', label_en: 'Brazilian Real',    label_ar: 'ريال برازيلي',      symbol: 'R$' },
  { code: 'JPY', label_en: 'Japanese Yen',      label_ar: 'ين ياباني',        symbol: '¥' },
  { code: 'CNY', label_en: 'Chinese Yuan',      label_ar: 'يوان صيني',        symbol: '¥' },
];

const LANGUAGES: { code: Locale; label: string; flag: string }[] = [
  { code: 'en', label: 'English',  flag: '🇬🇧' },
  { code: 'ar', label: 'العربية',  flag: '🇸🇦' },
];

const MAX_LOGO_BYTES = 1_500_000; // 1.5 MB raw file — base64 inflates ~33%

export default function SettingsPage() {
  const router = useRouter();
  const { user, logout, fetchMe } = useAuthStore();
  const { theme, language, toggleTheme, setLanguage } = useUiStore();

  // ── Local form state ──
  const [companyName, setCompanyName] = useState('');
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [currency, setCurrency] = useState('USD');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Hydrate from current user on mount + whenever user changes ──
  useEffect(() => {
    if (!user) return;
    setCompanyName(user.company_name || '');
    setLogoDataUrl(user.company_logo_url || null);
    setCurrency(user.preferred_currency || 'USD');
  }, [user]);

  // ── Logo upload (file → base64 data URL stored in state) ──
  const handleLogoFile = (file: File) => {
    setError(null);
    if (!file.type.startsWith('image/')) {
      setError(t('settings_logoMustBeImage', language));
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setError(`${t('settings_logoTooLarge', language)} — ${(file.size / 1024 / 1024).toFixed(1)}MB. Max 1.5 MB.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => setLogoDataUrl(String(e.target?.result || ''));
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await authApi.updateMe({
        company_name: companyName || undefined,
        company_logo_url: logoDataUrl, // null clears it, data URL replaces it
        preferred_currency: currency,
        preferred_language: language,
      });
      await fetchMe(); // refresh cached user
      setSavedAt(Date.now());
      setTimeout(() => setSavedAt(null), 3000);
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Failed to save settings. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  if (!user) {
    return (
      <div className="p-8 flex items-center justify-center h-full">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-8 animate-fade-in">
      <div className="mx-auto max-w-4xl flex flex-col gap-6">
        {/* Header */}
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white tracking-tight">
            {t('settings_title', language)}
          </h1>
          <p className="text-slate-500 dark:text-slate-400">
            {t('settings_manageAccountPrefs', language)}
          </p>
        </div>

        {/* Profile card (read-only display) */}
        <section className="bg-white dark:bg-surface-card rounded-xl shadow-sm border border-gray-200 dark:border-surface-border overflow-hidden">
          <div className="p-6 border-b border-gray-200 dark:border-surface-border flex items-center gap-4">
            <div className="w-16 h-16 bg-primary/10 text-primary rounded-full flex items-center justify-center font-bold text-2xl border-2 border-primary/20 shrink-0">
              {user.full_name?.[0]?.toUpperCase() || 'U'}
            </div>
            <div className="min-w-0">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white truncate">{user.full_name || 'System User'}</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 truncate">{user.email}</p>
            </div>
          </div>
        </section>

        {/* Company section — logo + name */}
        <section className="bg-white dark:bg-surface-card rounded-xl shadow-sm border border-gray-200 dark:border-surface-border overflow-hidden">
          <div className="p-6 border-b border-gray-200 dark:border-surface-border">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
              <Building2 className="w-4 h-4" />
              {t('settings_companyName', language)}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {t('settings_companyDesc', language)}
            </p>
          </div>

          <div className="p-6 flex flex-col md:flex-row gap-6">
            {/* Logo preview + upload */}
            <div className="shrink-0">
              <div className="w-32 h-32 rounded-xl border-2 border-dashed border-gray-300 dark:border-surface-border bg-gray-50 dark:bg-background-dark/50 flex items-center justify-center overflow-hidden">
                {logoDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logoDataUrl} alt="logo preview" className="w-full h-full object-contain p-2" />
                ) : (
                  <div className="text-center text-slate-400 text-xs px-2">
                    <Upload className="w-6 h-6 mx-auto mb-2" />
                    {t('settings_noLogo', language)}
                  </div>
                )}
              </div>
              <div className="flex gap-2 mt-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 text-xs px-3 py-1.5 rounded-md bg-primary hover:bg-primary-hover text-white font-medium transition-colors"
                >
                  {logoDataUrl
                    ? t('settings_changeLogo', language)
                    : t('settings_uploadLogo', language)}
                </button>
                {logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setLogoDataUrl(null)}
                    className="px-2 py-1.5 rounded-md text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors"
                    aria-label="Remove logo"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleLogoFile(f);
                  e.target.value = ''; // allow re-selecting same file
                }}
              />
              <p className="text-[10px] text-slate-400 mt-2 text-center">PNG · JPG · SVG · max 1.5MB</p>
            </div>

            {/* Company name field */}
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-slate-200 mb-2">
                {t('settings_companyName', language) || 'Company name'}
              </label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder={t('settings_companyNamePlaceholder', language)}
                maxLength={255}
                className="w-full px-4 py-2.5 bg-gray-50 dark:bg-background-dark border border-gray-200 dark:border-surface-border rounded-lg text-gray-900 dark:text-white text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none placeholder-slate-400"
              />
            </div>
          </div>
        </section>

        {/* Preferences section — language + currency + theme */}
        <section className="bg-white dark:bg-surface-card rounded-xl shadow-sm border border-gray-200 dark:border-surface-border overflow-hidden">
          <div className="p-6 border-b border-gray-200 dark:border-surface-border">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
              <SettingsIcon className="w-4 h-4" />
              {t('settings_preferences', language)}
            </h3>
          </div>

          <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Language */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-slate-200 mb-2 flex items-center gap-2">
                <Globe className="w-4 h-4" /> {t('settings_languageLabel', language)}
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as Locale)}
                className="w-full px-4 py-2.5 bg-gray-50 dark:bg-background-dark border border-gray-200 dark:border-surface-border rounded-lg text-gray-900 dark:text-white text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>{l.flag} {l.label}</option>
                ))}
              </select>
              <p className="text-[11px] text-slate-400 mt-1">{t('settings_languageHint', language)}</p>
            </div>

            {/* Currency */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-slate-200 mb-2 flex items-center gap-2">
                <DollarSign className="w-4 h-4" /> {t('settings_currency', language)}
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full px-4 py-2.5 bg-gray-50 dark:bg-background-dark border border-gray-200 dark:border-surface-border rounded-lg text-gray-900 dark:text-white text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>{c.code} — {language === 'ar' ? c.label_ar : c.label_en} ({c.symbol})</option>
                ))}
              </select>
              <p className="text-[11px] text-slate-400 mt-1">{t('settings_currencyHint', language)}</p>
            </div>

            {/* Theme */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-slate-200 mb-2 flex items-center gap-2">
                {theme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                {t('settings_theme', language)}
              </label>
              <button
                onClick={toggleTheme}
                className="w-full px-4 py-2.5 bg-gray-50 dark:bg-background-dark border border-gray-200 dark:border-surface-border rounded-lg text-gray-900 dark:text-white text-sm hover:bg-gray-100 dark:hover:bg-surface-hover transition-colors flex items-center justify-between"
              >
                <span>{theme === 'dark' ? t('settings_themeDark', language) : t('settings_themeLight', language)}</span>
                {theme === 'dark'
                  ? <Sun  size={16} className="text-amber-400" />
                  : <Moon size={16} className="text-slate-500" />}
              </button>
              <p className="text-[11px] text-slate-400 mt-1">{t('settings_themeHint', language)}</p>
            </div>
          </div>
          
          {/* Save Footer inside Preferences Card */}
          <div className="p-4 border-t border-gray-200 dark:border-surface-border bg-gray-50/50 dark:bg-background-dark/50 flex items-center justify-between gap-4">
            <div className="text-sm">
              {error && (
                <span className="text-red-600 dark:text-red-400 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" /> {error}
                </span>
              )}
              {savedAt && !error && (
                <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0" /> {t('settings_saved', language)}
                </span>
              )}
            </div>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 px-6 py-2.5 bg-primary hover:bg-primary-hover disabled:opacity-50 text-white rounded-lg font-medium text-sm shadow-md transition-all"
            >
              {saving
                ? <Loader2 className="w-4 h-4 animate-spin" />
                : <Save className="w-4 h-4" />}
              {saving ? t('settings_saving', language) : t('settings_save', language)}
            </button>
          </div>
        </section>

        {/* Security — change password */}
        <SecuritySection language={language} />

        {/* Account actions */}
        <section className="bg-white dark:bg-surface-card rounded-xl shadow-sm border border-gray-200 dark:border-surface-border overflow-hidden">
          <div className="p-6 border-b border-gray-200 dark:border-surface-border">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
              <LogOut className="w-4 h-4" />
              {t('settings_accountActions', language)}
            </h3>
          </div>
          <div className="p-6">
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-4 py-2 bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-500/20 hover:bg-red-100 dark:hover:bg-red-500/20 rounded-lg transition-colors font-medium text-sm"
            >
              <LogOut className="w-4 h-4" />
              {t('settings_signOut', language)}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

// ── Security card — change password (backend: POST /auth/change-password) ────
function SecuritySection({ language }: { language: Locale }) {
  const ar = language === 'ar';
  const user = useAuthStore((s) => s.user);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // ── Forgot password — fire the reset-email flow without leaving the page ──
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);
  const [forgotErr, setForgotErr] = useState<string | null>(null);

  const L = ar
    ? {
        title: 'الأمان', current: 'كلمة المرور الحالية', next: 'كلمة المرور الجديدة',
        confirm: 'تأكيد كلمة المرور الجديدة', submit: 'تغيير كلمة المرور', busy: 'جارٍ التغيير…',
        done: 'تم تغيير كلمة المرور بنجاح', forgot: 'نسيت كلمة المرور؟',
        tooShort: 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل',
        mismatch: 'كلمتا المرور غير متطابقتين',
        wrongCurrent: 'كلمة المرور الحالية غير صحيحة',
        forgotSending: 'جارٍ الإرسال…',
        forgotSent: 'لقد أرسلنا رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.',
        forgotError: 'تعذّر إرسال رابط إعادة التعيين. حاول مرة أخرى.',
      }
    : {
        title: 'Security', current: 'Current password', next: 'New password',
        confirm: 'Confirm new password', submit: 'Change password', busy: 'Changing…',
        done: 'Password changed successfully', forgot: 'Forgot your password?',
        tooShort: 'New password must be at least 8 characters',
        mismatch: 'New passwords do not match',
        wrongCurrent: 'Current password is incorrect',
        forgotSending: 'Sending…',
        forgotSent: 'We have sent a password reset link to your email.',
        forgotError: 'Could not send reset link. Please try again.',
      };

  const handleForgot = async () => {
    if (!user?.email || forgotBusy) return;
    setForgotBusy(true);
    setForgotErr(null);
    setForgotSent(false);
    try {
      await authApi.forgotPassword(user.email);
      // The endpoint always returns 200 (anti-enumeration); surface success.
      setForgotSent(true);
    } catch {
      setForgotErr(L.forgotError);
    } finally {
      setForgotBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setDone(false);
    if (next.length < 8) { setErr(L.tooShort); return; }
    if (next !== confirm) { setErr(L.mismatch); return; }
    setBusy(true);
    try {
      await authApi.changePassword(current, next);
      setDone(true);
      setCurrent(''); setNext(''); setConfirm('');
    } catch (e: any) {
      const detail = e?.response?.data?.detail;
      setErr(e?.response?.status === 400 || e?.response?.status === 401
        ? L.wrongCurrent
        : (typeof detail === 'string' ? detail : 'Something went wrong'));
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'w-full rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-[#0f0f1a] h-11 px-4 ' +
    'text-gray-900 dark:text-white placeholder-slate-400 focus:border-primary focus:ring-1 focus:ring-primary ' +
    'outline-none transition-all text-sm';

  return (
    <section className="bg-white dark:bg-surface-card rounded-xl shadow-sm border border-gray-200 dark:border-surface-border overflow-hidden">
      <div className="p-6 border-b border-gray-200 dark:border-surface-border">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
          <KeyRound className="w-4 h-4" />
          {L.title}
        </h3>
      </div>
      <form onSubmit={submit} className="p-6 flex flex-col gap-4 max-w-md">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">{L.current}</label>
          <input
            type={show ? 'text' : 'password'} dir="ltr" value={current} required
            autoComplete="current-password"
            onChange={(e) => setCurrent(e.target.value)} className={inputCls}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">{L.next}</label>
          <input
            type={show ? 'text' : 'password'} dir="ltr" value={next} required minLength={8}
            autoComplete="new-password"
            onChange={(e) => setNext(e.target.value)} className={inputCls}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">{L.confirm}</label>
          <input
            type={show ? 'text' : 'password'} dir="ltr" value={confirm} required minLength={8}
            autoComplete="new-password"
            onChange={(e) => setConfirm(e.target.value)} className={inputCls}
          />
        </div>

        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="self-start inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
        >
          {show ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          {show ? (ar ? 'إخفاء كلمات المرور' : 'Hide passwords') : (ar ? 'إظهار كلمات المرور' : 'Show passwords')}
        </button>

        {err && (
          <div className="flex items-center gap-2 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 px-3 py-2 text-xs text-red-600 dark:text-red-400">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {err}
          </div>
        )}
        {done && (
          <div className="flex items-center gap-2 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 px-3 py-2 text-xs text-emerald-600 dark:text-emerald-400">
            <Check className="w-3.5 h-3.5 shrink-0" /> {L.done}
          </div>
        )}
        {forgotSent && (
          <div className="flex items-center gap-2 rounded-lg bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 px-3 py-2 text-xs text-blue-600 dark:text-blue-400">
            <Check className="w-3.5 h-3.5 shrink-0" /> {L.forgotSent}
          </div>
        )}
        {forgotErr && (
          <div className="flex items-center gap-2 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 px-3 py-2 text-xs text-red-600 dark:text-red-400">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {forgotErr}
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <button
            type="submit" disabled={busy}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-600 disabled:opacity-60"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
            {busy ? L.busy : L.submit}
          </button>
          <button
            type="button"
            onClick={handleForgot}
            disabled={forgotBusy}
            className="text-xs font-medium text-primary hover:underline disabled:opacity-60 disabled:no-underline"
          >
            {forgotBusy ? L.forgotSending : L.forgot}
          </button>
        </div>
      </form>
    </section>
  );
}
