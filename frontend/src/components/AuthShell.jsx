import React from 'react';
import { CheckCircle2, Lock, ShieldCheck, Sparkles } from './GoogleIcon';
import LanguageSelector from './LanguageSelector';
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
    <div className="min-h-[100dvh] bg-[#F6F5F1] text-[#111827] font-['Inter'] flex flex-col justify-between px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-8 sm:py-6 selection:bg-orange-100 selection:text-[#EA580C]">
      {/* Top Bar */}
      <header className="max-w-5xl mx-auto w-full flex items-center justify-between gap-3 py-2">
        <button
          type="button"
          onClick={onNavigateToLanding}
          className={`flex items-center gap-2.5 text-left ${onNavigateToLanding ? 'cursor-pointer' : 'cursor-default'}`}
        >
          <div className="w-9 h-9 rounded-xl bg-[#111827] flex items-center justify-center font-bold font-['Outfit'] text-[#F97316] text-lg shadow-xs">
            E
          </div>
          <div className="leading-tight">
            <div className="font-['Outfit'] font-extrabold tracking-tight text-[#111827] text-lg leading-none flex items-baseline">
              efr
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#F97316] to-[#EA580C] font-black">
                a
              </span>
            </div>
            <div className="text-[9px] font-['IBM_Plex_Mono'] tracking-[0.16em] text-slate-500 font-semibold">
              HEALTH &amp; SPORTS
            </div>
          </div>
        </button>

        <div className="flex items-center gap-2 sm:gap-3">
          {onNavigateToLanding && (
            <button
              type="button"
              onClick={onNavigateToLanding}
              className="hidden sm:inline-block text-xs sm:text-sm font-medium text-slate-600 hover:text-[#111827] px-2.5 py-1.5 rounded-full hover:bg-white/70 transition cursor-pointer"
            >
              {t('auth.presentation')}
            </button>
          )}

          <LanguageSelector variant="light" />

          {/* Segmented Mode Switcher */}
          <div className="bg-white/90 border border-slate-200/80 p-1 rounded-full flex items-center text-xs font-semibold font-['Outfit'] shadow-2xs">
            <button
              type="button"
              onClick={onNavigateToLogin}
              className={`px-3 sm:px-3.5 py-1.5 rounded-full transition cursor-pointer ${
                isLogin
                  ? 'bg-[#111827] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#111827]'
              }`}
            >
              {t('auth.login')}
            </button>
            <button
              type="button"
              onClick={onNavigateToRegister}
              className={`px-3 sm:px-3.5 py-1.5 rounded-full transition cursor-pointer ${
                !isLogin
                  ? 'bg-[#111827] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#111827]'
              }`}
            >
              {t('auth.register')}
            </button>
          </div>
        </div>
      </header>

      {/* Unified Auth Card */}
      <main className="max-w-5xl mx-auto w-full my-auto py-4 sm:py-6">
        <div className="bg-white rounded-[28px] sm:rounded-[32px] shadow-xl shadow-slate-900/5 border border-slate-200/80 overflow-hidden grid grid-cols-1 lg:grid-cols-12 animate-fade-in">
          {/* Left Editorial Photo Panel (goes below form on mobile) */}
          <div className="order-2 lg:order-1 lg:col-span-5 relative min-h-[290px] lg:min-h-[540px] p-6 sm:p-8 text-white flex flex-col justify-between overflow-hidden group bg-[#0F172A]">
            <img
              src={heroImage}
              alt={heroImageAlt}
              className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1120]/92 via-[#0B1120]/65 to-[#0B1120]/45" />

            <div className="relative z-10 space-y-4">
              <div className="inline-flex items-center gap-1.5 bg-white/14 backdrop-blur-md border border-white/20 px-3 py-1 rounded-full text-[10px] font-['IBM_Plex_Mono'] font-semibold text-white">
                <Sparkles className="w-3.5 h-3.5 text-[#F97316]" />
                <span>
                  efr<strong className="text-[#F97316]">a</strong> • {t('auth.coachBadge')}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold font-['Outfit'] leading-tight">
                {heroHeadline}
              </h1>

              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                {heroDescription}
              </p>

              {heroHighlights.length > 0 && (
                <ul className="space-y-2.5 pt-2">
                  {heroHighlights.map((item) => (
                    <li key={item} className="flex items-center gap-2 text-xs sm:text-sm text-white/95 font-medium">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="relative z-10 pt-5 mt-6 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-[10px] font-['IBM_Plex_Mono'] text-slate-200">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#F97316]" /> {t('auth.isolatedAccount')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> {t('auth.lgpdBadge')}
              </span>
            </div>
          </div>

          {/* Right Form Panel (shown first on mobile) */}
          <div className="order-1 lg:order-2 lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase tracking-wider bg-[#F6F5F1] px-2.5 py-1 rounded-full border border-slate-200/70">
                  {formBadge}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-700 font-semibold">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  {t('auth.safeAccess')}
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#111827] font-['Outfit'] tracking-tight mb-1.5">
                {formTitle}
              </h2>
              <p className="text-slate-600 text-xs sm:text-sm mb-6">
                {formSubtitle}
              </p>

              {children}
            </div>

            <div className="mt-8 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <div>{footerPrompt}</div>
              <span className="text-[11px] font-['IBM_Plex_Mono'] text-slate-400">
                efr<strong className="text-[#EA580C]">a</strong>
              </span>
            </div>
          </div>
        </div>
      </main>

      {/* Minimal Footer */}
      <footer className="max-w-5xl mx-auto w-full flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 py-3 border-t border-slate-200/70">
        <div className="font-['IBM_Plex_Mono']">
          efr<strong className="text-[#EA580C]">a</strong> • {t('auth.footerSub')}
        </div>
        <div className="text-[11px] text-slate-400">
          {t('auth.footerPrivacy')}
        </div>
      </footer>
    </div>
  );
}
