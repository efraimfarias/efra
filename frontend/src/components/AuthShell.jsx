import React from 'react';
import { CheckCircle2, ChevronLeft, Lock, ShieldCheck, Sparkles } from './GoogleIcon';
import LanguageSelector from './LanguageSelector';
import ThemeToggle from './ThemeToggle';
import { useI18n } from '../i18n/I18nContext';

/**
 * Shared authentication shell so LoginView and RegisterView share identical
 * header, editorial photography panel, card proportions and footer.
 */
export default function AuthShell({
  mode, // 'login' | 'register'
  onNavigateToLogin,
  onNavigateToRegister,
  onNavigateToLanding,
  heroImage = '/images/coach-cycling.jpg',
  heroImageAlt = 'Atleta em treino ao ar livre',
  heroHeadline,
  heroDescription,
  heroHighlights = [],
  formBadge,
  formTitle,
  formSubtitle,
  children,
  footerPrompt
}) {
  const isLogin = mode === 'login';
  const { t } = useI18n();

  return (
    <div className="min-h-[100dvh] bg-white md:bg-[#F6F5F1] dark:bg-[#0B1120] text-[#111827] dark:text-slate-100 font-['Inter'] flex flex-col justify-between px-5 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-8 sm:py-6 selection:bg-orange-100 dark:selection:bg-orange-500/30 selection:text-[#EA580C] dark:selection:text-orange-300 transition-colors">
      {/* Top Bar */}
      <header className="max-w-5xl mx-auto w-full flex items-center justify-between gap-3 py-1.5 sm:py-2 select-none [-webkit-tap-highlight-color:transparent]">
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {onNavigateToLanding && (
            <button
              type="button"
              onClick={onNavigateToLanding}
              aria-label={t('auth.presentation')}
              className="sm:hidden w-10 h-10 -ml-1.5 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800 active:scale-95 transition cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          <button
            type="button"
            onClick={onNavigateToLanding}
            className={`flex items-center gap-2.5 text-left ${onNavigateToLanding ? 'cursor-pointer' : 'cursor-default'}`}
          >
            <div className="w-9 h-9 rounded-xl bg-[#111827] dark:bg-[#1E293B] dark:border dark:border-slate-700 flex items-center justify-center font-bold font-['Outfit'] text-[#F97316] text-lg shadow-xs">
              E
            </div>
            <div className="leading-tight">
              <div className="font-['Outfit'] font-extrabold tracking-tight text-[#111827] dark:text-white text-lg leading-none flex items-baseline">
                efr
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#F97316] to-[#EA580C] font-black">
                  a
                </span>
              </div>
              <div className="text-[9px] font-sans tracking-[0.14em] text-slate-500 dark:text-slate-400 font-semibold">
                HEALTH &amp; SPORTS
              </div>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {onNavigateToLanding && (
            <button
              type="button"
              onClick={onNavigateToLanding}
              className="hidden sm:inline-block text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-[#111827] dark:hover:text-white px-2.5 py-1.5 rounded-full hover:bg-white/70 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              {t('auth.presentation')}
            </button>
          )}

          <ThemeToggle variant="light" />
          <LanguageSelector variant="light" />

          {/* Desktop Segmented Mode Switcher */}
          <div className="hidden sm:flex bg-white/90 dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-1 rounded-full items-center text-xs font-semibold font-['Outfit'] shadow-2xs">
            <button
              type="button"
              onClick={onNavigateToLogin}
              className={`px-3.5 py-1.5 rounded-full transition cursor-pointer ${
                isLogin
                  ? 'bg-[#111827] dark:bg-[#F97316] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#111827] dark:hover:text-white'
              }`}
            >
              {t('auth.login')}
            </button>
            <button
              type="button"
              onClick={onNavigateToRegister}
              className={`px-3.5 py-1.5 rounded-full transition cursor-pointer ${
                !isLogin
                  ? 'bg-[#111827] dark:bg-[#F97316] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#111827] dark:hover:text-white'
              }`}
            >
              {t('auth.register')}
            </button>
          </div>
        </div>
      </header>

      {/* Unified Auth Card (edge-to-edge native surface on mobile, split card on desktop) */}
      <main className="max-w-5xl mx-auto w-full flex-1 flex flex-col justify-start md:justify-center py-2 sm:py-6">
        <div className="bg-transparent md:bg-white md:dark:bg-[#111827] rounded-none md:rounded-[32px] shadow-none md:shadow-xl md:shadow-slate-900/5 md:dark:shadow-black/40 border-0 md:border md:border-slate-200/80 md:dark:border-slate-800 md:overflow-hidden grid grid-cols-1 lg:grid-cols-12 animate-fade-in">
          {/* Left Editorial Photo Panel (Desktop split view) */}
          <div className="hidden lg:flex lg:order-1 lg:col-span-5 relative min-h-[540px] p-8 text-white flex-col justify-between overflow-hidden group bg-[#0F172A]">
            <img
              src={heroImage}
              alt={heroImageAlt}
              className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1120]/92 via-[#0B1120]/65 to-[#0B1120]/45" />

            <div className="relative z-10 space-y-4">
              <div className="inline-flex items-center gap-1.5 bg-white/14 backdrop-blur-md border border-white/20 px-3 py-1 rounded-full text-[11px] font-sans font-semibold text-white">
                <Sparkles className="w-3.5 h-3.5 text-[#F97316]" />
                <span>
                  efr<strong className="text-[#F97316]">a</strong> • {t('auth.coachBadge')}
                </span>
              </div>

              <h1 className="text-3xl font-extrabold font-['Outfit'] leading-tight">
                {heroHeadline}
              </h1>

              <p className="text-sm text-slate-200 leading-relaxed">
                {heroDescription}
              </p>

              {heroHighlights.length > 0 && (
                <ul className="space-y-2.5 pt-2">
                  {heroHighlights.map((item) => (
                    <li key={item} className="flex items-center gap-2 text-sm text-white/95 font-medium">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="relative z-10 pt-5 mt-6 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-[11px] font-sans text-slate-200">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#F97316]" /> {t('auth.isolatedAccount')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> {t('auth.lgpdBadge')}
              </span>
            </div>
          </div>

          {/* Right Form Panel (Full native app layout on Mobile) */}
          <div className="lg:order-2 lg:col-span-7 px-0 py-3 sm:p-10 lg:p-12 flex flex-col justify-between">
            <div>
              {/* Mobile-native segmented tab bar */}
              <div className="sm:hidden grid grid-cols-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl mb-6 select-none [-webkit-tap-highlight-color:transparent]">
                <button
                  type="button"
                  onClick={onNavigateToLogin}
                  className={`min-h-[42px] rounded-xl text-sm font-semibold font-['Outfit'] transition cursor-pointer ${
                    isLogin
                      ? 'bg-[#111827] dark:bg-[#F97316] text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#111827] dark:hover:text-white'
                  }`}
                >
                  {t('auth.login')}
                </button>
                <button
                  type="button"
                  onClick={onNavigateToRegister}
                  className={`min-h-[42px] rounded-xl text-sm font-semibold font-['Outfit'] transition cursor-pointer ${
                    !isLogin
                      ? 'bg-[#111827] dark:bg-[#F97316] text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#111827] dark:hover:text-white'
                  }`}
                >
                  {t('auth.register')}
                </button>
              </div>

              <div className="hidden md:flex items-center justify-between gap-2 mb-3">
                <span className="text-[11px] font-sans font-semibold text-slate-500 dark:text-slate-300 uppercase tracking-wider bg-[#F6F5F1] dark:bg-slate-800 px-2.5 py-1 rounded-full border border-slate-200/70 dark:border-slate-700">
                  {formBadge}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  {t('auth.safeAccess')}
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#111827] dark:text-white font-['Outfit'] tracking-tight mb-1">
                {formTitle}
              </h2>
              <p className="text-slate-500 dark:text-slate-400 sm:text-slate-600 text-sm mb-6 leading-snug sm:leading-relaxed">
                {formSubtitle}
              </p>

              {children}
            </div>

            <div className="hidden md:block mt-8 pt-5 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-slate-600 dark:text-slate-300">
                <div>{footerPrompt}</div>
                <span className="text-xs font-sans font-semibold text-slate-400 dark:text-slate-500">
                  efr<strong className="text-[#EA580C]">a</strong>
                </span>
              </div>
              <div className="lg:hidden flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Lock className="w-3 h-3 text-[#F97316]" /> {t('auth.isolatedAccount')}
                </span>
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-emerald-500" /> {t('auth.lgpdBadge')}
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Discreet 1-line Mobile Privacy Note & Full Desktop Footer */}
      <div className="md:hidden text-center text-[11px] text-slate-400 dark:text-slate-500 py-2 flex items-center justify-center gap-1.5">
        <Lock className="w-3 h-3 text-[#F97316]" />
        <span>{t('auth.isolatedAccount')} • {t('auth.lgpdBadge')}</span>
      </div>

      <footer className="hidden md:flex max-w-5xl mx-auto w-full flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 py-3 border-t border-slate-200/70 dark:border-slate-800">
        <div className="font-sans font-medium">
          efr<strong className="text-[#EA580C]">a</strong> • {t('auth.footerSub')}
        </div>
        <div className="text-[11px] text-slate-400">
          {t('auth.footerPrivacy')}
        </div>
      </footer>
    </div>
  );
}
