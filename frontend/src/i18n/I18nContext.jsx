import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  LANGUAGES,
  MONTHS_FULL,
  MONTHS_SHORT,
  WEEKDAYS_FULL,
  WEEKDAYS_SHORT,
  translations
} from './translations';

const STORAGE_KEY = '@efrAI:lang';

const I18nContext = createContext(null);

const resolvePath = (obj, path) => {
  if (!obj || !path) return undefined;
  return path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
};

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && LANGUAGES.some((l) => l.code === saved)) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'pt';
  });

  const setLang = useCallback((nextLang) => {
    if (!LANGUAGES.some((l) => l.code === nextLang)) return;
    setLangState(nextLang);
    try {
      localStorage.setItem(STORAGE_KEY, nextLang);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const meta = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];
    document.documentElement.lang = meta.htmlLang;
  }, [lang]);

  const t = useCallback(
    (key, params) => {
      const dict = translations[lang] || translations.pt;
      let val = resolvePath(dict, key);
      if (val === undefined) {
        val = resolvePath(translations.pt, key);
      }
      if (val === undefined) return key;
      if (typeof val === 'string' && params) {
        return Object.entries(params).reduce(
          (str, [pKey, pVal]) => str.replace(new RegExp(`\\{${pKey}\\}`, 'g'), String(pVal)),
          val
        );
      }
      return val;
    },
    [lang]
  );

  const L = useCallback(
    (pt, en, es) => {
      if (lang === 'en') return en ?? pt;
      if (lang === 'es') return es ?? en ?? pt;
      return pt;
    },
    [lang]
  );

  const value = useMemo(
    () => ({
      lang,
      setLang,
      t,
      L,
      languages: LANGUAGES,
      monthsShort: MONTHS_SHORT[lang] || MONTHS_SHORT.pt,
      monthsFull: MONTHS_FULL[lang] || MONTHS_FULL.pt,
      weekdaysFull: WEEKDAYS_FULL[lang] || WEEKDAYS_FULL.pt,
      weekdaysShort: WEEKDAYS_SHORT[lang] || WEEKDAYS_SHORT.pt
    }),
    [lang, setLang, t, L]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside I18nProvider');
  }
  return ctx;
}
