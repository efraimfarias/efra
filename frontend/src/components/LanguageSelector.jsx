import React, { useState, useEffect, useRef } from 'react';
import { Check, Globe } from '../components/GoogleIcon';
import { useI18n } from '../i18n/I18nContext';

/**
 * Reusable Globe + Dropdown language selector (Português / English / Español).
 * variant: 'dark' (Navbar), 'light' (AuthShell / scrolled header), 'transparent' (Landing hero top)
 */
export default function LanguageSelector({ variant = 'dark', compact = false }) {
  const { lang, setLang, t, languages } = useI18n();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const current = languages.find((l) => l.code === lang) || languages[0];

  const buttonClasses =
    variant === 'dark'
      ? 'text-slate-300 hover:text-white hover:bg-slate-800 border-transparent'
      : variant === 'transparent'
        ? 'text-white/90 hover:text-white hover:bg-white/15 border-white/20'
        : 'text-slate-600 hover:text-[#111827] hover:bg-slate-100 border-slate-200/80 bg-white/80 dark:text-slate-200 dark:hover:text-white dark:bg-slate-800/90 dark:hover:bg-slate-800 dark:border-slate-700';

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        title={t('lang.title')}
        aria-label={t('lang.select')}
        aria-expanded={open}
        className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-2 rounded-lg border text-xs font-['IBM_Plex_Mono'] font-bold transition-colors cursor-pointer ${buttonClasses}`}
      >
        <Globe className="w-4 h-4 shrink-0" />
        {!compact && <span className="hidden sm:inline">{current.shortLabel}</span>}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 z-[60] w-44 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl p-1.5 space-y-0.5 text-[#111827] dark:text-slate-100 animate-fade-in">
          <div className="px-2.5 py-1 text-[10px] font-['IBM_Plex_Mono'] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            {t('lang.title')}
          </div>
          {languages.map((item) => {
            const isSelected = item.code === lang;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => {
                  setLang(item.code);
                  setOpen(false);
                }}
                className={`w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-xs font-['Outfit'] font-semibold transition cursor-pointer ${
                  isSelected
                    ? 'bg-orange-50 dark:bg-orange-500/15 text-[#EA580C] dark:text-[#FB923C] font-bold'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className="text-sm leading-none">{item.flag}</span>
                  <span>{item.label}</span>
                </span>
                {isSelected && <Check className="w-3.5 h-3.5 text-[#F97316] shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
