import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff } from './GoogleIcon';
import AuthShell from './AuthShell';
import { useI18n } from '../i18n/I18nContext';

export default function RegisterView({ onNavigateToLogin, onNavigateToLanding }) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password })
      });

      const data = await response.json();

      if (response.ok) {
        setSuccess(true);
        setTimeout(() => {
          onNavigateToLogin();
        }, 1800);
      } else {
        setError(data.message || t('auth.registerView.errRegister'));
      }
    } catch {
      setError(t('auth.registerView.errServer'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      mode="register"
      onNavigateToLogin={onNavigateToLogin}
      onNavigateToRegister={() => {}}
      onNavigateToLanding={onNavigateToLanding}
      heroImage="/images/recovery-wellness.jpg"
      heroImageAlt="Atleta se preparando para iniciar o ciclo de treinos"
      heroHeadline={
        <>
          {t('auth.registerView.heroTitlePrefix')}
          <span className="text-[#F97316]">{t('auth.registerView.heroTitleAccent')}</span>
        </>
      }
      heroDescription={t('auth.registerView.heroDesc')}
      heroHighlights={[
        t('auth.registerView.h1'),
        t('auth.registerView.h2'),
        t('auth.registerView.h3')
      ]}
      formBadge={t('auth.registerView.badge')}
      formTitle={t('auth.registerView.title')}
      formSubtitle={t('auth.registerView.subtitle')}
      footerPrompt={
        <span>
          {t('auth.registerView.hasAccount')}{' '}
          <button
            type="button"
            onClick={onNavigateToLogin}
            className="text-[#EA580C] font-bold hover:underline cursor-pointer"
          >
            {t('auth.registerView.signInNow')}
          </button>
        </span>
      }
    >
      {error && (
        <div className="mb-4 p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 rounded-2xl text-xs font-semibold">
          {error}
        </div>
      )}
      {success && (
        <div className="mb-4 p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-300 rounded-2xl text-xs font-semibold">
          {t('auth.registerView.successMsg')}
        </div>
      )}

      <form onSubmit={handleRegister} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
            {t('auth.registerView.nameLabel')}
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('auth.registerView.namePlaceholder')}
            autoComplete="name"
            className="w-full min-h-[48px] px-4 py-3 bg-[#F8FAFC] dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl sm:rounded-2xl text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-base sm:text-sm focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-[#F97316] focus:border-transparent transition"
            required
          />
        </div>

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
              placeholder={t('auth.registerView.passwordPlaceholder')}
              autoComplete="new-password"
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

        <button
          type="submit"
          disabled={loading || success}
          className="w-full min-h-[48px] bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-white font-semibold sm:font-bold font-['Outfit'] py-3 px-6 rounded-2xl sm:rounded-full transition-all duration-150 active:scale-[0.99] flex items-center justify-center gap-2 shadow-md shadow-orange-500/20 hover:-translate-y-0.5 cursor-pointer mt-2 select-none [-webkit-tap-highlight-color:transparent]"
        >
          {loading ? (
            <span className="inline-block animate-spin">⟳</span>
          ) : (
            <>
              <span>{t('auth.registerView.submit')}</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>
    </AuthShell>
  );
}
