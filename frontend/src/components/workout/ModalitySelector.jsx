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

  return (
    <div className="space-y-3">
      {/* Category Selector Tabs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {MODALITY_CATEGORIES.map((cat) => {
          const isCatActive = activeCategory === cat.id;
          const hasSelectedChild = selectedEntry.category === cat.id;
          return (
            <button
              type="button"
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`px-3 py-2 rounded-xl border text-left transition flex items-center justify-between cursor-pointer ${
                isCatActive
                  ? 'bg-[#111827] text-white border-slate-800 shadow-xs'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              <span className="font-['Outfit'] font-bold text-xs truncate">{cat.label}</span>
              {hasSelectedChild && (
                <span className="w-2 h-2 rounded-full bg-[#F97316] shrink-0 ml-1.5" title="Modalidade selecionada neste grupo" />
              )}
            </button>
          );
        })}
      </div>

      {/* Modalities in Active Category */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-2">
        {categoryModalities.map((m) => {
          const isSelected = value?.toLowerCase() === m.code.toLowerCase();
          return (
            <button
              type="button"
              key={m.code}
              onClick={() => onChange(m.code)}
              className={`p-2.5 rounded-xl border text-center transition flex flex-col items-center justify-center gap-1 cursor-pointer ${
                isSelected
                  ? 'bg-[#111827] text-white border-slate-800 ring-2 ring-[#F97316] shadow-sm'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              <GoogleIcon name={m.icon} className="w-5 h-5" />
              <span className="font-['Outfit'] font-bold text-[11px] leading-tight">{m.label}</span>
              <span className={`text-[9px] font-['IBM_Plex_Mono'] ${isSelected ? 'text-[#F97316] font-bold' : 'text-slate-400'}`}>
                {m.code}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
