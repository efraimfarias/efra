import React, { useState, useEffect, useMemo, useRef } from 'react';
import GoogleIcon from '../GoogleIcon';
import {
  MODALITY_CATEGORIES,
  MODALITY_CATALOG,
  getModalityEntry,
  getModalityLabel,
  getModalitySubtitle,
  getCategoryLabel
} from '../../schemas/modalitySchema';
import { useI18n } from '../../i18n/I18nContext';

const DEFAULT_QUICK_CODES = ['Run', 'Ride', 'PoolSwim', 'WeightTraining', 'Triathlon'];

export default function ModalitySelector({ value, onChange }) {
  const { L, lang } = useI18n();
  const [apiModalities, setApiModalities] = useState([]);
  const [isExpanded, setIsExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef(null);

  const selectedEntry = useMemo(() => getModalityEntry(value), [value]);

  useEffect(() => {
    let active = true;
    fetch('/api/modalities')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (active && Array.isArray(data) && data.length > 0) {
          setApiModalities(data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (isExpanded) {
      const id = setTimeout(() => searchInputRef.current?.focus(), 40);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [isExpanded]);

  const modalitiesList = useMemo(() => {
    if (apiModalities.length === 0) return MODALITY_CATALOG;

    const merged = MODALITY_CATALOG.map((local) => {
      const remote = apiModalities.find((r) => r.code.toLowerCase() === local.code.toLowerCase());
      return remote ? { ...local, label: remote.label || local.label } : local;
    });

    for (const remote of apiModalities) {
      if (!merged.some((m) => m.code.toLowerCase() === remote.code.toLowerCase())) {
        merged.push({
          code: remote.code,
          label: remote.label,
          category:
            remote.groupCode === 'SWIMMING' || remote.groupCode === 'MULTISPORT'
              ? 'AQUATICS_MULTISPORT'
              : remote.groupCode,
          schemaGroup: remote.groupCode,
          icon: 'emoji_events'
        });
      }
    }
    return merged;
  }, [apiModalities]);

  const quickItems = useMemo(() => {
    const defaults = DEFAULT_QUICK_CODES
      .map((code) => modalitiesList.find((m) => m.code.toLowerCase() === code.toLowerCase()))
      .filter(Boolean);

    const isDefaultSelected = defaults.some(
      (m) => m.code.toLowerCase() === selectedEntry.code.toLowerCase()
    );

    if (!isDefaultSelected && selectedEntry?.code) {
      const fromCatalog =
        modalitiesList.find((m) => m.code.toLowerCase() === selectedEntry.code.toLowerCase()) ||
        selectedEntry;
      return [fromCatalog, ...defaults];
    }

    return defaults;
  }, [modalitiesList, selectedEntry]);

  const groupedCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MODALITY_CATEGORIES.map((cat) => {
      const localizedCatLabel = getCategoryLabel(cat, lang);
      const catMatch = q && (cat.label.toLowerCase().includes(q) || localizedCatLabel.toLowerCase().includes(q));
      const items = modalitiesList.filter((m) => {
        if (m.category !== cat.id) return false;
        if (!q || catMatch) return true;
        const locLabel = getModalityLabel(m, lang);
        const locSub = getModalitySubtitle(m, lang);
        return (
          locLabel.toLowerCase().includes(q) ||
          m.label.toLowerCase().includes(q) ||
          (locSub && locSub.toLowerCase().includes(q)) ||
          (m.subtitle && m.subtitle.toLowerCase().includes(q)) ||
          m.code.toLowerCase().includes(q)
        );
      });
      return { ...cat, localizedLabel: localizedCatLabel, items };
    }).filter((cat) => cat.items.length > 0);
  }, [modalitiesList, searchQuery, lang]);

  const handleSelectModality = (code) => {
    onChange(code);
    setIsExpanded(false);
    setSearchQuery('');
  };

  return (
    <div className="space-y-2.5 font-sans">
      {/* Barra Principal de Acesso Rápido (Grid 2 colunas equilibrado no mobile + flex inline no desktop) */}
      <div
        className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 select-none"
        style={{ WebkitTapHighlightColor: 'transparent' }}
      >
        {quickItems.map((m) => {
          const isSelected = value?.toLowerCase() === m.code.toLowerCase();
          const mLabel = getModalityLabel(m, lang);
          const mSub = getModalitySubtitle(m, lang);
          return (
            <button
              type="button"
              key={m.code}
              onClick={() => handleSelectModality(m.code)}
              title={mSub || mLabel}
              className={`min-h-[44px] px-3 py-2 rounded-xl border transition flex items-center justify-between sm:justify-start gap-2 cursor-pointer min-w-0 ${
                isSelected
                  ? 'bg-[#111827] dark:bg-[#F97316] text-white border-[#F97316] ring-2 ring-[#F97316]/25 shadow-sm'
                  : 'bg-slate-50/90 dark:bg-[#1E293B] hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 hover:shadow-2xs'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <GoogleIcon
                  name={m.icon}
                  className={`w-4 h-4 shrink-0 ${isSelected ? 'text-[#F97316] dark:text-white' : 'text-slate-500 dark:text-slate-400'}`}
                />
                <span className="font-sans font-semibold text-xs truncate">{mLabel}</span>
              </span>
              {isSelected && (
                <span className="w-4 h-4 rounded-full bg-[#F97316] dark:bg-white/25 text-white flex items-center justify-center shrink-0">
                  <GoogleIcon name="check" className="w-3 h-3" />
                </span>
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          aria-expanded={isExpanded}
          className={`min-h-[44px] sm:ml-auto px-3 py-2 rounded-xl border text-xs font-sans tabular-nums font-semibold transition flex items-center justify-between sm:justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
            isExpanded
              ? 'bg-[#111827] dark:bg-slate-800 text-[#F97316] border-[#111827] dark:border-slate-700 shadow-xs'
              : 'bg-white dark:bg-[#1E293B] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-[#111827] dark:hover:text-white border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
          }`}
        >
          <span className="flex items-center gap-1.5">
            <GoogleIcon name="apps" className="w-4 h-4 shrink-0" />
            <span>{L('Todas', 'All', 'Todas')} ({modalitiesList.length})</span>
          </span>
          <GoogleIcon
            name={isExpanded ? 'expand_less' : 'expand_more'}
            className="w-4 h-4 shrink-0"
          />
        </button>
      </div>

      {/* Catálogo Completo Pesquisável (abre apenas sob demanda) */}
      {isExpanded && (
        <div
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              setIsExpanded(false);
            }
          }}
          className="bg-slate-50/90 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-3.5 space-y-3 animate-fade-in"
        >
          {/* Busca instantânea */}
          <div className="relative">
            <GoogleIcon
              name="search"
              className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={L(
                'Buscar modalidade... Ex: Trail, Gravel, HIIT, Crossfit, Águas Abertas',
                'Search sport... e.g. Trail, Gravel, HIIT, CrossFit, Open Water',
                'Buscar deporte... Ej: Trail, Gravel, HIIT, CrossFit, Aguas Abiertas'
              )}
              className="w-full pl-9 pr-8 py-2.5 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl text-base sm:text-xs font-semibold text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#F97316] focus:border-transparent"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={L('Limpar busca', 'Clear search', 'Limpiar búsqueda')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <GoogleIcon name="close" className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {groupedCatalog.length === 0 ? (
            <div className="py-4 text-center text-xs font-sans text-slate-400 dark:text-slate-500">
              {L(
                `Nenhuma modalidade encontrada para "${searchQuery}".`,
                `No sports found for "${searchQuery}".`,
                `No se encontraron deportes para "${searchQuery}".`
              )}
            </div>
          ) : (
            <div className="space-y-3 max-h-[260px] overflow-y-auto pr-1">
              {groupedCatalog.map((cat) => (
                <div key={cat.id} className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-sans font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <GoogleIcon name={cat.icon} className="w-3.5 h-3.5 text-[#F97316]" />
                    <span>{cat.localizedLabel}</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5">
                    {cat.items.map((m) => {
                      const isSelected = value?.toLowerCase() === m.code.toLowerCase();
                      const mLabel = getModalityLabel(m, lang);
                      const mSub = getModalitySubtitle(m, lang);
                      return (
                        <button
                          type="button"
                          key={m.code}
                          onClick={() => handleSelectModality(m.code)}
                          className={`relative px-2.5 py-2.5 sm:py-2 rounded-xl border text-left transition flex items-center gap-2 cursor-pointer ${
                            isSelected
                              ? 'bg-[#111827] dark:bg-[#F97316] text-white border-[#F97316] shadow-xs'
                              : 'bg-white dark:bg-[#111827] hover:bg-orange-50/40 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-orange-300 dark:hover:border-orange-500/50'
                          }`}
                        >
                          <GoogleIcon
                            name={m.icon}
                            className={`w-4 h-4 shrink-0 ${isSelected ? 'text-[#F97316] dark:text-white' : 'text-slate-500 dark:text-slate-400'}`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-sans font-semibold text-xs sm:text-[11px] leading-tight truncate">
                              {mLabel}
                            </div>
                            {mSub && (
                              <div
                                className={`text-[9px] leading-tight truncate ${
                                  isSelected ? 'text-slate-300 dark:text-orange-100' : 'text-slate-400 dark:text-slate-500'
                                }`}
                              >
                                {mSub}
                              </div>
                            )}
                          </div>
                          {isSelected && (
                            <GoogleIcon name="check_circle" filled className="w-3.5 h-3.5 text-[#F97316] dark:text-white shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
