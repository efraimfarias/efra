import React from 'react';
import GoogleIcon from './GoogleIcon';
import { useTheme } from '../theme/ThemeContext';
import { useI18n } from '../i18n/I18nContext';

/**
 * Toggle de Tema Claro / Escuro consistente para Desktop, Mobile, Landing e Auth.
 * @param {'dark' | 'light' | 'transparent' | 'surface' | 'pill'} variant
 */
export default function ThemeToggle({ variant = 'dark', showLabel = false, className = '' }) {
  const { isDark, toggleTheme } = useTheme();
  const { L } = useI18n();

  const label = isDark
    ? L('Modo Claro', 'Light Mode', 'Modo Claro')
    : L('Modo Escuro', 'Dark Mode', 'Modo Oscuro');

  const shortLabel = isDark
    ? L('Claro', 'Light', 'Claro')
    : L('Escuro', 'Dark', 'Oscuro');

  const toneClass =
    variant === 'transparent'
      ? 'bg-white/12 hover:bg-white/22 text-white border border-white/20 backdrop-blur-md'
      : variant === 'light'
        ? 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-slate-700 shadow-2xs'
        : variant === 'surface'
          ? 'bg-slate-100 hover:bg-slate-200/80 text-slate-700 border border-slate-200/90 dark:bg-slate-800/90 dark:hover:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
          : 'bg-[#1F2937]/90 hover:bg-slate-800 text-slate-200 hover:text-white border border-slate-700/80';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={label}
      aria-label={label}
      style={{ WebkitTapHighlightColor: 'transparent' }}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl transition-all duration-200 active:scale-95 cursor-pointer select-none ${
        showLabel ? 'px-3 py-1.5 text-xs font-semibold font-sans' : 'w-9 h-9 md:w-8 md:h-8'
      } ${toneClass} ${className}`}
    >
      <GoogleIcon
        name={isDark ? 'light_mode' : 'dark_mode'}
        filled
        className={`w-4 h-4 ${isDark ? 'text-amber-400' : variant === 'light' || variant === 'surface' ? 'text-slate-600 dark:text-amber-400' : 'text-slate-300'}`}
      />
      {showLabel && <span className="whitespace-nowrap">{shortLabel}</span>}
    </button>
  );
}
