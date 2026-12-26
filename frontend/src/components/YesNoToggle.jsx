import React from 'react';
import { useI18n } from '../i18n/I18nContext';

export const parseTags = (raw) => {
  if (!raw) return [];
  return String(raw)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
};

export const joinTags = (arr) => arr.join(', ');

export default function YesNoToggle({ value, onChange, dangerOnYes = false }) {
  const { L } = useI18n();
  return (
    <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 font-['IBM_Plex_Mono'] text-xs font-bold shrink-0">
      <button
        type="button"
        onClick={() => onChange(true)}
        className={`px-3 py-1.5 rounded-md transition cursor-pointer ${
          value === true
            ? dangerOnYes
              ? 'bg-rose-600 text-white shadow-xs'
              : 'bg-[#111827] dark:bg-[#F97316] text-[#F97316] dark:text-white shadow-xs'
            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        {L('SIM', 'YES', 'SÍ')}
      </button>
      <button
        type="button"
        onClick={() => onChange(false)}
        className={`px-3 py-1.5 rounded-md transition cursor-pointer ${
          value === false
            ? 'bg-emerald-600 text-white shadow-xs'
            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        {L('NÃO', 'NO', 'NO')}
      </button>
    </div>
  );
}
