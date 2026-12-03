import React, { useState, useEffect, useMemo } from 'react';
import GoogleIcon from '../GoogleIcon';
import {
  MODALITY_CATEGORIES,
  MODALITY_CATALOG,
  getModalityEntry
} from '../../schemas/modalitySchema';

export default function ModalitySelector({ value, onChange }) {
  const [apiModalities, setApiModalities] = useState([]);
  const selectedEntry = useMemo(() => getModalityEntry(value), [value]);
  const [activeCategory, setActiveCategory] = useState(selectedEntry.category || 'RUN_WALK');

  useEffect(() => {
    setActiveCategory(getModalityEntry(value).category || 'RUN_WALK');
  }, [value]);

  useEffect(() => {
    let active = true;
    fetch('/api/modalities')
      .then(res => (res.ok ? res.json() : []))
      .then(data => {
        if (active && Array.isArray(data) && data.length > 0) {
          setApiModalities(data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const modalitiesList = useMemo(() => {
    if (apiModalities.length === 0) return MODALITY_CATALOG;

    const merged = MODALITY_CATALOG.map(local => {
      const remote = apiModalities.find(r => r.code.toLowerCase() === local.code.toLowerCase());
      return remote ? { ...local, label: remote.label || local.label } : local;
    });

    for (const remote of apiModalities) {
      if (!merged.some(m => m.code.toLowerCase() === remote.code.toLowerCase())) {
        merged.push({
          code: remote.code,
          label: remote.label,
          category: remote.groupCode === 'SWIMMING' || remote.groupCode === 'MULTISPORT'
            ? 'AQUATICS_MULTISPORT'
            : remote.groupCode,
          schemaGroup: remote.groupCode,
          icon: 'emoji_events'
        });
      }
    }
    return merged;
  }, [apiModalities]);

  const categoryModalities = useMemo(
    () => modalitiesList.filter(m => m.category === activeCategory),
    [modalitiesList, activeCategory]
  );

  const gridColsClass = useMemo(() => {
    if (categoryModalities.length <= 4) return 'grid-cols-2 sm:grid-cols-4';
    if (categoryModalities.length >= 6) return 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6';
    return 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5';
  }, [categoryModalities.length]);

  return (
    <div className="space-y-3">
      {/* Category Filter Tabs (Segmented Bar — never truncates labels) */}
      <div className="flex flex-wrap gap-1.5 bg-slate-100/90 p-1.5 rounded-xl border border-slate-200/80">
        {MODALITY_CATEGORIES.map((cat) => {
          const isCatActive = activeCategory === cat.id;
          const hasSelectedChild = selectedEntry.category === cat.id;
          return (
            <button
              type="button"
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`flex-1 min-w-fit px-3 py-2 rounded-lg text-left transition flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
                isCatActive
                  ? 'bg-[#111827] text-white shadow-xs'
                  : 'bg-transparent hover:bg-white/80 text-slate-600 hover:text-slate-900'
              }`}
            >
              <GoogleIcon
                name={cat.icon}
                className={`w-4 h-4 shrink-0 ${isCatActive ? 'text-[#F97316]' : 'text-slate-500'}`}
              />
              <span className="font-['Outfit'] font-bold text-xs">{cat.label}</span>
              {hasSelectedChild && !isCatActive && (
                <span
                  className="w-2 h-2 rounded-full bg-[#F97316] shrink-0"
                  title="Modalidade atual pertence a esta categoria"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Modalities in Active Category */}
      <div className={`grid ${gridColsClass} gap-2`}>
        {categoryModalities.map((m) => {
          const isSelected = value?.toLowerCase() === m.code.toLowerCase();
          return (
            <button
              type="button"
              key={m.code}
              onClick={() => onChange(m.code)}
              className={`relative p-3 rounded-xl border text-center transition flex flex-col items-center justify-center gap-1 cursor-pointer ${
                isSelected
                  ? 'bg-[#111827] text-white border-[#F97316] ring-2 ring-[#F97316]/30 shadow-sm'
                  : 'bg-slate-50/80 hover:bg-white text-slate-800 border-slate-200 hover:border-slate-300 hover:shadow-xs'
              }`}
            >
              {isSelected && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#F97316] text-white flex items-center justify-center">
                  <GoogleIcon name="check" className="w-2.5 h-2.5" />
                </span>
              )}
              <GoogleIcon
                name={m.icon}
                className={`w-5 h-5 ${isSelected ? 'text-[#F97316]' : 'text-slate-600'}`}
              />
              <span className="font-['Outfit'] font-bold text-xs leading-tight mt-0.5">{m.label}</span>
              {m.subtitle && (
                <span className={`text-[10px] leading-tight ${isSelected ? 'text-slate-300' : 'text-slate-400'}`}>
                  {m.subtitle}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
