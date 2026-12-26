import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff } from './GoogleIcon';
import AuthShell from './AuthShell';
import { useI18n } from '../i18n/I18nContext';

export default function LoginView({ onLoginSuccess, onNavigateToRegister, onNavigateToLanding }) {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (response.ok && data.status === 'success') {
        const serialized = JSON.stringify(data.user);
        if (rememberMe) {
          localStorage.setItem('@EfraSports:user', serialized);
          sessionStorage.removeItem('@EfraSports:user');
        } else {
          sessionStorage.setItem('@EfraSports:user', serialized);
          localStorage.removeItem('@EfraSports:user');
        }
        onLoginSuccess();
      } else {
        setError(data.message || t('auth.loginView.errAuth'));
      }
    } catch {
      setError(t('auth.loginView.errServer'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      mode="login"
      onNavigateToLogin={() => {}}
      onNavigateToRegister={onNavigateToRegister}
      onNavigateToLanding={onNavigateToLanding}
      heroImage="/images/coach-cycling.jpg"
      heroImageAlt="Ciclista treinando ao nascer do sol"
      heroHeadline={
        <>
          {t('auth.loginView.heroTitlePrefix')}
          <span className="text-[#F97316]">{t('auth.loginView.heroTitleAccent')}</span>
        </>
      }
      heroDescription={t('auth.loginView.heroDesc')}
      heroHighlights={[
        t('auth.loginView.h1'),
        t('auth.loginView.h2'),
        t('auth.loginView.h3')
      ]}
      formBadge={t('auth.loginView.badge')}
      formTitle={t('auth.loginView.title')}
      formSubtitle={t('auth.loginView.subtitle')}
      footerPrompt={
        <span>
          {t('auth.loginView.noAccount')}{' '}
          <button
            type="button"
            onClick={onNavigateToRegister}
            className="text-[#EA580C] font-bold hover:underline cursor-pointer"
          >
            {t('auth.loginView.createFree')}
          </button>
        </span>
      }
    >
      {error && (
        <div className="mb-4 p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 rounded-2xl text-xs font-semibold">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
            {t('auth.emailLabel')}
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t('auth.emailPlaceholder')}
            autoComplete="email"
            className="w-full min-h-[48px] px-4 py-3 bg-[#F8FAFC] dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl sm:rounded-2xl text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-base sm:text-sm focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-[#F97316] focus:border-transparent transition"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
            {t('auth.passwordLabel')}
          </label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('auth.passwordLabel')}
              autoComplete="current-password"
              className="w-full min-h-[48px] px-4 py-3 pr-12 bg-[#F8FAFC] dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl sm:rounded-2xl text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-base sm:text-sm focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-[#F97316] focus:border-transparent transition"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? t('auth.passwordHide') : t('auth.passwordShow')}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 active:bg-slate-200/60 dark:active:bg-slate-700 cursor-pointer [-webkit-tap-highlight-color:transparent]"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs sm:text-[13px] text-slate-600 dark:text-slate-300">
          <label className="min-h-[40px] flex items-center gap-2.5 cursor-pointer select-none [-webkit-tap-highlight-color:transparent]">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded text-[#F97316] focus:ring-[#F97316] border-slate-300 dark:border-slate-600 dark:bg-slate-800"
            />
            <span>{t('auth.loginView.rememberMe')}</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full min-h-[48px] bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-white font-semibold sm:font-bold font-['Outfit'] py-3 px-6 rounded-2xl sm:rounded-full transition-all duration-150 active:scale-[0.99] flex items-center justify-center gap-2 shadow-md shadow-orange-500/20 hover:-translate-y-0.5 cursor-pointer mt-2 select-none [-webkit-tap-highlight-color:transparent]"
        >
          {loading ? (
            <span className="inline-block animate-spin">⟳</span>
          ) : (
            <>
              <span>{t('auth.loginView.submit')}</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>
    </AuthShell>
  );
}
