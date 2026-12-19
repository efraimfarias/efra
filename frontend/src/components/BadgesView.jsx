import React, { useState, useEffect, useMemo } from 'react';
import {
  Check,
  Lock,
  Plus,
  RefreshCw,
  Trash2,
  X
} from './GoogleIcon';
import GoogleIcon from './GoogleIcon';
import { useI18n } from '../i18n/I18nContext';

const CATEGORY_TABS = [
  { id: 'ALL', label: 'Todas', icon: 'workspace_premium' },
  { id: 'START', label: 'Início & Adesão', icon: 'flag' },
  { id: 'RUN_WALK', label: 'Corrida', icon: 'directions_run' },
  { id: 'CYCLING', label: 'Ciclismo', icon: 'directions_bike' },
  { id: 'SWIMMING', label: 'Natação', icon: 'pool' },
  { id: 'GYM_MULTI', label: 'Força & Multi', icon: 'fitness_center' },
  { id: 'CONSISTENCY', label: 'Consistência', icon: 'local_fire_department' }
];

const TIER_STYLES = {
  BRONZE: {
    label: 'BRONZE',
    emblem: 'bg-gradient-to-br from-amber-600 to-orange-800 text-white border-amber-400 shadow-amber-900/20',
    pill: 'bg-amber-50 text-amber-800 border-amber-200',
    cardAccent: 'border-amber-200 hover:border-amber-300'
  },
  PRATA: {
    label: 'PRATA',
    emblem: 'bg-gradient-to-br from-slate-500 to-slate-700 text-white border-slate-300 shadow-slate-700/20',
    pill: 'bg-slate-100 text-slate-700 border-slate-300',
    cardAccent: 'border-slate-300 hover:border-slate-400'
  },
  OURO: {
    label: 'OURO',
    emblem: 'bg-gradient-to-br from-amber-400 via-[#F97316] to-amber-600 text-white border-yellow-300 shadow-orange-500/30',
    pill: 'bg-orange-50 text-[#EA580C] border-orange-200',
    cardAccent: 'border-orange-200 hover:border-[#F97316]'
  },
  LENDARIO: {
    label: 'LENDÁRIO',
    emblem: 'bg-gradient-to-br from-[#111827] via-orange-600 to-rose-600 text-white border-[#F97316] shadow-orange-500/30',
    pill: 'bg-[#111827] text-[#F97316] border-slate-700',
    cardAccent: 'border-[#F97316]/60 hover:border-[#F97316]'
  }
};

const formatDateBr = (iso) => {
  if (!iso || !iso.includes('-')) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

const getPlaceholderForBadge = (badge) => {
  if (!badge) return 'Ex: 100';
  if (badge.metricType === 'TIME_ASC') return 'Ex: 19:42 ou 01:28:15';
  if (badge.metricType === 'PACE_ASC') return 'Ex: 04:15';
  if (badge.unitLabel === 'W') return 'Ex: 280';
  if (badge.unitLabel === 'kg') return 'Ex: 120';
  if (badge.unitLabel === 'km/h') return 'Ex: 34.5';
  if (badge.unitLabel === 'reps') return 'Ex: 25';
  return `Ex: 50 (${badge.unitLabel || ''})`;
};

export default function BadgesView({ athleteId = 1, refreshTrigger = 0, onRecordsUpdated }) {
  const { t } = useI18n();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'UNLOCKED' | 'LOCKED'
  const [error, setError] = useState('');

  // Modal de registro manual de marca pessoal na badge
  const [editingBadge, setEditingBadge] = useState(null);
  const [manualValue, setManualValue] = useState('');
  const [manualDate, setManualDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [manualNotes, setManualNotes] = useState('');
  const [savingManual, setSavingManual] = useState(false);
  const [manualError, setManualError] = useState('');

  const fetchBadges = async (isReeval = false) => {
    if (isReeval) setEvaluating(true);
    else setLoading(true);
    setError('');
    try {
      const res = await fetch(
        isReeval ? `/api/badges/evaluate?athleteId=${athleteId}` : `/api/badges?athleteId=${athleteId}`,
        {
          method: isReeval ? 'POST' : 'GET',
          credentials: 'include'
        }
      );
      if (!res.ok) throw new Error('Falha ao carregar conquistas');
      const json = await res.json();
      setData(json);
      if (isReeval && onRecordsUpdated) onRecordsUpdated();
    } catch (err) {
      setError(err.message || 'Erro ao carregar badges.');
    } finally {
      setLoading(false);
      setEvaluating(false);
    }
  };

  useEffect(() => {
    fetchBadges(false);
  }, [athleteId, refreshTrigger]);

  const openManualModal = (badge) => {
    setEditingBadge(badge);
    setManualValue('');
    setManualDate(badge.unlockedDate || new Date().toISOString().slice(0, 10));
    setManualNotes('');
    setManualError('');
  };

  const handleSaveManual = async (e) => {
    e.preventDefault();
    if (!editingBadge || !manualValue.trim()) {
      setManualError('Informe o valor da sua marca.');
      return;
    }
    setSavingManual(true);
    setManualError('');
    try {
      const res = await fetch(`/api/badges/manual?athleteId=${athleteId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          recordKey: editingBadge.recordKey,
          valueInput: manualValue.trim(),
          achievedDate: manualDate,
          notes: manualNotes.trim() || null
        })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Erro ao salvar marca');
      setData(json);
      setEditingBadge(null);
      if (onRecordsUpdated) onRecordsUpdated();
    } catch (err) {
      setManualError(err.message || 'Falha ao salvar marca.');
    } finally {
      setSavingManual(false);
    }
  };

  const handleClearManualRecord = async (recordId) => {
    if (!recordId) return;
    try {
      const res = await fetch(`/api/badges/record/${recordId}?athleteId=${athleteId}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      if (!res.ok) throw new Error('Falha ao limpar marca');
      const json = await res.json();
      setData(json);
      if (onRecordsUpdated) onRecordsUpdated();
    } catch (err) {
      setError(err.message || 'Erro ao limpar marca.');
    }
  };

  const filteredBadges = useMemo(() => {
    const list = data?.badges || [];
    return list.filter((b) => {
      if (activeCategory !== 'ALL' && b.category !== activeCategory) return false;
      if (statusFilter === 'UNLOCKED' && !b.unlocked) return false;
      if (statusFilter === 'LOCKED' && b.unlocked) return false;
      return true;
    });
  }, [data, activeCategory, statusFilter]);

  if (loading) {
    return (
      <div className="p-10 text-center text-slate-500 font-['IBM_Plex_Mono'] text-sm">
        {t('badges.loading')}
      </div>
    );
  }

  const xpTotal = data?.xpTotal || 0;
  const level = data?.level || 1;
  const levelName = data?.levelName || 'Iniciante';
  const nextLevelXp = data?.nextLevelXp || 500;
  const prevLevelXp = (level - 1) * 500;
  const levelSpan = Math.max(1, nextLevelXp - prevLevelXp);
  const levelPct = Math.min(100, Math.max(0, Math.round(((xpTotal - prevLevelXp) / levelSpan) * 100)));
  const unlockedCount = data?.unlockedCount || 0;
  const totalCount = data?.totalCount || 0;

  return (
    <div className="max-w-[1720px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5">
      {/* 1. Hero Banner de Badges + Nível + XP */}
      <div className="p-4 sm:p-6 rounded-2xl border border-slate-200 bg-white shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-start sm:items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#111827] border-2 border-[#F97316] flex flex-col items-center justify-center text-[#F97316] shrink-0 shadow-md">
            <span className="text-[9px] font-['IBM_Plex_Mono'] font-bold uppercase leading-none text-slate-400">NVL</span>
            <span className="text-2xl font-black font-['Outfit'] leading-none mt-0.5">{level}</span>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-2xl font-bold font-['Outfit'] text-[#111827]">
                {t('badges.title')}
              </h1>
              <span className="bg-[#F97316] text-white text-[10px] font-['IBM_Plex_Mono'] font-extrabold px-2 py-0.5 rounded uppercase">
                {levelName} • {xpTotal} XP
              </span>
              <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-['IBM_Plex_Mono'] font-extrabold px-2 py-0.5 rounded">
                {t('badges.unlocked', { unlocked: unlockedCount, total: totalCount })}
              </span>
            </div>

            <p className="text-xs text-slate-500 font-medium">
              {t('badges.subtitle')}
            </p>

            <div className="flex items-center gap-3 max-w-md pt-0.5">
              <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                <div
                  className="h-full bg-gradient-to-r from-[#F97316] to-amber-400 rounded-full transition-all duration-500"
                  style={{ width: `${levelPct}%` }}
                />
              </div>
              <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 whitespace-nowrap">
                {xpTotal} / {nextLevelXp} XP
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => fetchBadges(true)}
          disabled={evaluating}
          className="w-full lg:w-auto justify-center bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-extrabold font-['Outfit'] px-5 py-2.5 rounded-xl transition flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${evaluating ? 'animate-spin' : ''}`} />
          {evaluating ? t('badges.updating') : t('badges.updateHistory')}
        </button>
      </div>

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold">
          {error}
        </div>
      )}

      {/* 2. Barra de Filtros por Categoria e Status */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {CATEGORY_TABS.map((tab) => {
            const active = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-['IBM_Plex_Mono'] font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  active
                    ? 'bg-[#111827] text-[#F97316] shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <GoogleIcon name={tab.icon} className="w-4 h-4" />
                {t(`badges.categories.${tab.id}`)}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 font-['IBM_Plex_Mono'] text-xs font-bold">
          {[
            { id: 'ALL', label: `Todas (${totalCount})` },
            { id: 'UNLOCKED', label: `Conquistadas (${unlockedCount})` },
            { id: 'LOCKED', label: `Não Obtidas (${Math.max(0, totalCount - unlockedCount)})` }
          ].map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStatusFilter(st.id)}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                statusFilter === st.id
                  ? 'bg-[#F97316] text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3. Grade Unificada de Badges */}
      {filteredBadges.length === 0 ? (
        <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-slate-400 font-['IBM_Plex_Mono'] text-xs">
          Nenhuma badge encontrada neste filtro.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredBadges.map((badge) => {
            const tier = TIER_STYLES[badge.tier] || TIER_STYLES.BRONZE;
            const isUnlocked = Boolean(badge.unlocked);

            return (
              <div
                key={badge.badgeKey}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-all ${
                  isUnlocked
                    ? `bg-white ${tier.cardAccent} shadow-xs hover:shadow-md`
                    : 'bg-slate-100/90 border-slate-200 text-slate-500 grayscale opacity-80'
                }`}
              >
                {/* Topo: Medalha + Nível + XP + Título */}
                <div className="flex items-start gap-3">
                  <div
                    className={`w-14 h-14 rounded-2xl border-2 flex items-center justify-center shrink-0 relative ${
                      isUnlocked
                        ? `${tier.emblem} shadow-md`
                        : 'bg-slate-200 border-slate-300 text-slate-400'
                    }`}
                  >
                    <GoogleIcon name={badge.icon} filled={isUnlocked} className="w-7 h-7" />
                    {!isUnlocked && (
                      <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-slate-600 text-white flex items-center justify-center border-2 border-slate-100">
                        <Lock className="w-3 h-3" />
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span
                        className={`text-[9px] font-['IBM_Plex_Mono'] font-extrabold px-1.5 py-0.5 rounded border ${
                          isUnlocked ? tier.pill : 'bg-slate-200 text-slate-500 border-slate-300'
                        }`}
                      >
                        {tier.label}
                      </span>
                      <span
                        className={`text-[10px] font-['IBM_Plex_Mono'] font-bold ${
                          isUnlocked ? 'text-[#EA580C]' : 'text-slate-400'
                        }`}
                      >
                        +{badge.xp} XP
                      </span>
                    </div>

                    <h3
                      className={`text-sm font-bold font-['Outfit'] leading-snug mt-1 ${
                        isUnlocked ? 'text-[#111827]' : 'text-slate-600'
                      }`}
                    >
                      {badge.title}
                    </h3>
                  </div>
                </div>

                {/* Melhor Marca Pessoal (quando a badge representa também um RP) */}
                {badge.hasRecord && badge.bestMarkDisplay && (
                  <div className="px-3 py-2 rounded-xl bg-orange-50/70 border border-orange-200/80 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[9px] font-['IBM_Plex_Mono'] font-bold uppercase text-orange-700">
                        Melhor Marca
                      </div>
                      <div className="text-lg font-black font-['Outfit'] text-[#111827] leading-tight">
                        {badge.bestMarkDisplay}
                      </div>
                    </div>
                    {badge.previousMarkDisplay && (
                      <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                        era {badge.previousMarkDisplay}
                      </span>
                    )}
                  </div>
                )}

                {/* Objetivo para conquistar */}
                <div
                  className={`p-2.5 rounded-xl border text-xs leading-relaxed ${
                    isUnlocked
                      ? 'bg-slate-50 border-slate-100 text-slate-600'
                      : 'bg-slate-200/60 border-slate-300/70 text-slate-500'
                  }`}
                >
                  <div className="text-[9px] font-['IBM_Plex_Mono'] font-bold uppercase tracking-wider mb-0.5 opacity-75">
                    Objetivo para conquistar:
                  </div>
                  <p className="font-medium">{badge.objectiveText}</p>
                </div>

                {/* Progresso e Ações */}
                <div className="space-y-1.5 pt-0.5 font-['IBM_Plex_Mono']">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className={isUnlocked ? 'text-emerald-700 font-bold' : 'text-slate-500 font-semibold'}>
                      {badge.progressLabel}
                    </span>
                    <span className={isUnlocked ? 'text-emerald-700 font-extrabold' : 'text-slate-500 font-bold'}>
                      {badge.progressPct}%
                    </span>
                  </div>

                  <div className={`w-full h-2 rounded-full overflow-hidden ${isUnlocked ? 'bg-emerald-100' : 'bg-slate-200'}`}>
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isUnlocked ? 'bg-emerald-500' : 'bg-slate-400'
                      }`}
                      style={{ width: `${badge.progressPct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between pt-1 text-[10px] gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isUnlocked ? (
                        <>
                          <span className="inline-flex items-center gap-1 font-extrabold text-emerald-700">
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                            CONQUISTADA
                          </span>
                          {badge.unlockedDate && (
                            <span className="text-slate-400">{formatDateBr(badge.unlockedDate)}</span>
                          )}
                        </>
                      ) : (
                        <span className="text-slate-400 font-bold truncate">BLOQUEADA</span>
                      )}
                    </div>

                    {badge.supportsManualRecord && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openManualModal(badge)}
                          className={`px-2 py-0.5 rounded font-bold border transition cursor-pointer inline-flex items-center gap-0.5 ${
                            isUnlocked
                              ? 'bg-slate-100 hover:bg-orange-50 text-slate-600 hover:text-[#EA580C] border-slate-200'
                              : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
                          }`}
                          title={badge.bestMarkDisplay ? 'Atualizar marca manualmente' : 'Registrar marca manualmente'}
                        >
                          <Plus className="w-3 h-3" />
                          {badge.bestMarkDisplay ? 'Editar' : 'Registrar'}
                        </button>
                        {badge.manualEntry && badge.recordId && (
                          <button
                            type="button"
                            onClick={() => handleClearManualRecord(badge.recordId)}
                            className="p-0.5 rounded text-slate-400 hover:text-rose-600 transition cursor-pointer"
                            title="Limpar marca manual"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal para registrar / editar marca pessoal diretamente em uma Badge */}
      {editingBadge && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-4">
          <div className="bg-white rounded-t-3xl md:rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:pb-5 space-y-4 efra-bottom-sheet">
            <div className="md:hidden flex justify-center -mt-2 pb-1">
              <span className="w-10 h-1 rounded-full bg-slate-300" />
            </div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold uppercase text-[#F97316]">
                  Registrar Marca na Badge
                </div>
                <h3 className="text-lg font-bold font-['Outfit'] text-[#111827]">
                  {editingBadge.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingBadge(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveManual} className="space-y-3">
              <div>
                <label className="block text-xs font-bold font-['IBM_Plex_Mono'] text-slate-600 mb-1">
                  Valor / Marca Obtida ({editingBadge.unitLabel || editingBadge.unit})
                </label>
                <input
                  type="text"
                  value={manualValue}
                  onChange={(e) => setManualValue(e.target.value)}
                  placeholder={getPlaceholderForBadge(editingBadge)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-medium focus:outline-hidden focus:border-[#F97316]"
                  autoFocus
                />
                {editingBadge.bestMarkDisplay && (
                  <p className="text-[11px] text-slate-400 mt-1">
                    Marca atual: <strong className="text-slate-600">{editingBadge.bestMarkDisplay}</strong>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold font-['IBM_Plex_Mono'] text-slate-600 mb-1">
                  Data da Conquista
                </label>
                <input
                  type="date"
                  value={manualDate}
                  onChange={(e) => setManualDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-medium focus:outline-hidden focus:border-[#F97316]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold font-['IBM_Plex_Mono'] text-slate-600 mb-1">
                  Observações (opcional)
                </label>
                <input
                  type="text"
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  placeholder="Ex: Prova oficial, treino de tiro, academia..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-medium focus:outline-hidden focus:border-[#F97316]"
                />
              </div>

              {manualError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs font-semibold">
                  {manualError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingBadge(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingManual}
                  className="px-5 py-2 rounded-xl text-xs font-extrabold text-white bg-[#F97316] hover:bg-[#EA580C] cursor-pointer disabled:opacity-50"
                >
                  {savingManual ? 'Salvando...' : 'Salvar Marca'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
