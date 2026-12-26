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
import {
  BADGE_RANK_LABELS,
  BADGE_TIER_LABELS,
  BADGE_TRANSLATIONS,
  formatBadgeProgress
} from '../i18n/badgeTranslations';

const CATEGORY_TABS = [
  { id: 'ALL', label: 'Todas', icon: 'workspace_premium' },
  { id: 'START', label: 'Início & Adesão', icon: 'flag' },
  { id: 'RUN_WALK', label: 'Corrida', icon: 'directions_run' },
  { id: 'CYCLING', label: 'Ciclismo', icon: 'directions_bike' },
  { id: 'SWIMMING', label: 'Natação', icon: 'pool' },
  { id: 'GYM_MULTI', label: 'Força & Multi', icon: 'fitness_center' },
  { id: 'CONSISTENCY', label: 'Consistência', icon: 'local_fire_department' }
];

const TRIATHLON_EMBLEM_META = {
  TRI_SPRINT: '25.7K',
  TRI_OLYMPIC: '51.5K',
  TRI_HALF_703: '70.3',
  TRI_IRONMAN_1406: '226K',
  TRI_BRICK: null,
  MULTI_TRI_SESSIONS_3: null,
  TRI_BRICK_5: null,
  TRI_BRICK_15: null
};

const TIER_ORDER = {
  BRONZE: 1,
  PRATA: 2,
  OURO: 3,
  LENDARIO: 4
};

// Sequência progressiva agrupada por família em comum (Bronze -> Prata -> Ouro -> Lendário lado a lado)
const BADGE_SEQUENCE_KEYS = [
  // Sessões Gerais (START)
  'FIRST_WORKOUT', 'TEN_SESSIONS', 'TWENTY_FIVE_SESSIONS', 'FIFTY_SESSIONS', 'CENTURY_SESSIONS', 'TWO_HUNDRED_SESSIONS',
  // Corrida: Distância Única (400m -> 50km+)
  'RUN_400M', 'RUN_800M', 'RUN_1000M', 'RUN_1K', 'RUN_3K', 'RUN_5K', 'RUN_10K', 'RUN_15K', 'RUN_21K', 'RUN_LONG_STRONG', 'RUN_ULTRA_35K', 'RUN_42K', 'RUN_ULTRA_50K',
  // Natação: Distância Única (50m -> 5.000m)
  'SWIM_50M', 'SWIM_100M', 'SWIM_200M', 'SWIM_400M', 'SWIM_800M', 'SWIM_1000M', 'SWIM_1500M', 'SWIM_2000M', 'SWIM_2500M', 'SWIM_3000M', 'SWIM_5000M',
  // Consistência: Streaks (3d -> 30d)
  'STREAK_3D', 'CONSISTENCY_DAY_STREAK', 'STREAK_7D', 'STREAK_14D', 'STREAK_21D', 'STREAK_30D',
  // Início: Perfil, Eventos & Notas
  'EARLY_ADOPTER_PROFILE', 'ANAMNESIS_COMPLETE',
  'EVENT_PLANNER', 'EVENT_COMMANDER_3',
  'VOICE_OF_ATHLETE', 'VOICE_OF_ATHLETE_50',
  // Ciclismo: Distância Única (40K -> 200K)
  'BIKE_40K', 'BIKE_60K', 'BIKE_80K', 'BIKE_100K', 'BIKE_160K', 'BIKE_200K',
  // Garmin
  'GARMIN_CONNECTED', 'GARMIN_SYNC_10', 'GARMIN_SYNC_50',
  // Corrida: Frequência & Pace
  'RUN_WALK_STEP', 'RUN_SESSIONS_25', 'RUN_SESSIONS_75', 'RUN_ALL_WEATHER_RUNNER',
  'RUN_SUB6_PACE', 'RUN_SUB5_PACE', 'RUN_BEST_PACE_5K', 'RUN_BEST_KM_SUB4', 'RUN_SUB430_PACE', 'RUN_KM_FLASH_330', 'RUN_SUB4_PACE',
  // Força: Sessões, Exercícios & Mobilidade
  'GYM_5_SESSIONS', 'GYM_10_SESSIONS', 'GYM_20_SESSIONS', 'GYM_50_SESSIONS', 'GYM_100_SESSIONS',
  'GYM_MAX_PUSHUPS', 'GYM_MAX_CRUNCHES', 'GYM_MAX_PULLUPS',
  'MOBILITY_ZEN_5', 'MOBILITY_ZEN_15',
  // Corrida: Esteira, Controle & Progressão
  'RUN_TREADMILL_MASTER', 'RUN_ZERO_STOP', 'RUN_PROGRESSIVE_5', 'RUN_PACE_SNIPER',
  // Ciclismo: Sessões, Rolo & Off-road
  'BIKE_SESSIONS_10', 'BIKE_VIRTUAL_10', 'BIKE_MTB_GRAVEL_5', 'BIKE_SESSIONS_50',
  // Natação: Sessões
  'SWIM_SESSIONS_10', 'SWIM_SESSIONS_30',
  // Corrida: Cadência, Trail & Altimetria
  'RUN_CADENCE_175', 'RUN_CADENCE_180', 'RUN_CADENCE_ELITE',
  'RUN_TRAIL_BLAZER', 'RUN_MAX_ELEV', 'RUN_CLIMBER_1000M', 'RUN_TRAIL_50K', 'RUN_MOUNTAIN_KING', 'RUN_CLIMBER_3000M', 'RUN_CLIMBER_10000M',
  // Ciclismo: Velocidade & Potência
  'BIKE_BEST_SPD_20K', 'BIKE_SPEED_30KMH', 'BIKE_BEST_SPD_40K', 'BIKE_SPEED_35KMH',
  'BIKE_PWR_5S', 'BIKE_PWR_1M', 'BIKE_PWR_5M', 'BIKE_WATT_ENGINE_200', 'BIKE_PWR_20M_FTP', 'BIKE_PWR_60M', 'BIKE_WATT_ROCKET_250',
  // Natação: Volume Acumulado
  'SWIM_TOTAL_10K', 'SWIM_TOTAL_25K', 'SWIM_TOTAL_50K', 'SWIM_TOTAL_100K',
  // Força: HIIT & Tonelagem
  'HIIT_WARRIOR_5', 'HIIT_WARRIOR_15',
  'GYM_10_HOURS', 'GYM_TOTAL_10_TONS', 'GYM_MAX_TONNAGE', 'GYM_TOTAL_50_TONS',
  // Consistência: Horas Totais
  'TOTAL_HOURS_25', 'TOTAL_HOURS_50', 'TOTAL_HOURS_100', 'TOTAL_HOURS_250',
  // Corrida: Zonas & Volume Total
  'RUN_Z2_MASTER', 'RUN_Z2_50_MIN', 'RUN_LOW_HR_HERO', 'RUN_Z2_90_MIN', 'RUN_HEART_EFFICIENCY',
  'RUN_TOTAL_100K', 'RUN_TOTAL_500K', 'RUN_TOTAL_1000K', 'RUN_TOTAL_2000K',
  // Força: 1RMs
  'GYM_OHP_1RM', 'GYM_ROW_1RM', 'GYM_BENCH_1RM', 'GYM_SQUAT_1RM', 'GYM_DEADLIFT_1RM',
  // Consistência: FDS & Meses
  'WEEKEND_WARRIOR_5', 'ALL_YEAR_MONTHS_3', 'ALL_YEAR_MONTHS_6',
  // Ciclismo: Total Km
  'BIKE_TOTAL_500K', 'BIKE_TOTAL_2000K', 'BIKE_TOTAL_5000K',
  // Multiesporte, Bricks & Triathlon
  'MULTI_TRI_SESSIONS_3', 'TRI_BRICK', 'CROSS_SAME_DAY_5', 'TRI_BRICK_5', 'TRI_BRICK_15',
  'TRI_SPRINT', 'TRI_OLYMPIC', 'TRI_HALF_703', 'TRI_IRONMAN_1406',
  // Corrida: Tempo & Semanas Verdes
  'RUN_MAX_TIME', 'RUN_50_HOURS',
  'WEEK_WARRIOR', 'WEEK_WARRIOR_4', 'WEEK_WARRIOR_12',
  // Corrida: Longões & Provas
  'RUN_MAX_DIST', 'RUN_SUNDAY_CLUB', 'RUN_DOUBLE_DIGITS_5', 'RUN_FIVE_LONGS', 'RUN_BACK_TO_BACK_LONGS', 'RUN_RACE_GRADUATE', 'RUN_TEN_HALF_MARATHONS', 'RUN_MARATHON_PAIR',
  // Ciclismo: Tempo & Mês
  'BIKE_MAX_TIME', 'BIKE_CADENCE_90', 'BIKE_MAX_DIST', 'BIKE_250K_MONTH', 'BIKE_50_HOURS', 'BIKE_600K_MONTH',
  // Natação: Águas Abertas, Metragem & Pace
  'SWIM_OPEN_WATER', 'SWIM_OPEN_WATER_10',
  'SWIM_MAX_METERS', 'SWIM_20_HOURS', 'SWIM_10K_MONTH',
  // Início: Multimodal & Precisão
  'TRIPLE_THREAT', 'ALL_ROUNDER_4',
  // Corrida: Tiros, Limiar & Volume Sem/Mês
  'RUN_SPEEDSTER_10', 'RUN_TEMPO_MASTER', 'RUN_Z5_HUNTER', 'RUN_Z4_ENGINE', 'RUN_TEMPO_20', 'RUN_SPEEDSTER_25',
  // Consistência: Recordes & Feedback
  'CONSISTENCY_WEEK_KM', 'CONSISTENCY_WEEK_HOURS', 'HIGH_ENERGY_25', 'CONSISTENCY_MONTH_KM', 'WEEK_10H', 'MONTH_30H',
  'PRECISION_90_FIVE',
  // Natação: Sub-Pace
  'SWIM_SUB2_PACE', 'SWIM_BEST_PACE', 'SWIM_SUB145_PACE',
  // Corrida: Semanas, Meses, 10K & Meia
  'RUN_50K_WEEK', 'RUN_80K_WEEK', 'RUN_100K_MONTH', 'RUN_200K_MONTH', 'RUN_300K_MONTH',
  'TOTAL_TSS_2000', 'TOTAL_TSS_5000', 'TOTAL_TSS_10000',
  'RUN_SUB50_10K', 'RUN_SUB45_10K', 'RUN_SUB40_10K',
  // Ciclismo: Montanha
  'BIKE_MAX_ELEV', 'BIKE_ELEV_5000M',
  // Provas-Alvo & Meia Maratona Tempo
  'FINISH_RACE_GOAL', 'FINISH_RACE_GOAL_3',
  'RUN_HM_SUB2H', 'RUN_HM_SUB145'
];

const BADGE_SEQUENCE_RANK = BADGE_SEQUENCE_KEYS.reduce((acc, key, idx) => {
  acc[key] = idx;
  return acc;
}, {});

const TIER_STYLES = {
  BRONZE: {
    label: 'BRONZE',
    emblem: 'bg-gradient-to-br from-amber-600 to-orange-800 text-white border-amber-400 shadow-amber-900/20',
    pill: 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60',
    cardAccent: 'border-amber-200 dark:border-amber-800/50 hover:border-amber-300 dark:hover:border-amber-700'
  },
  PRATA: {
    label: 'PRATA',
    emblem: 'bg-gradient-to-br from-slate-500 to-slate-700 text-white border-slate-300 shadow-slate-700/20',
    pill: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700',
    cardAccent: 'border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600'
  },
  OURO: {
    label: 'OURO',
    emblem: 'bg-gradient-to-br from-amber-400 via-[#F97316] to-amber-600 text-white border-yellow-300 shadow-orange-500/30',
    pill: 'bg-orange-50 dark:bg-orange-500/15 text-[#EA580C] dark:text-orange-300 border-orange-200 dark:border-orange-500/40',
    cardAccent: 'border-orange-200 dark:border-orange-500/40 hover:border-[#F97316]'
  },
  LENDARIO: {
    label: 'LENDÁRIO',
    emblem: 'bg-gradient-to-br from-[#111827] via-orange-600 to-rose-600 text-white border-[#F97316] shadow-orange-500/30',
    pill: 'bg-[#111827] dark:bg-[#1E293B] text-[#F97316] border-slate-700',
    cardAccent: 'border-[#F97316]/60 hover:border-[#F97316]'
  }
};

const formatDateByLang = (iso, lang) => {
  if (!iso || !iso.includes('-')) return '';
  const [y, m, d] = iso.split('-');
  if (lang === 'en') return `${m}/${d}/${y}`;
  return `${d}/${m}/${y}`;
};

const getPlaceholderForBadge = (badge, lang) => {
  const prefix = lang === 'en' ? 'e.g.: ' : lang === 'es' ? 'Ej.: ' : 'Ex: ';
  if (!badge) return `${prefix}100`;
  if (badge.metricType === 'TIME_ASC') return lang === 'en' ? 'e.g.: 19:42 or 01:28:15' : lang === 'es' ? 'Ej.: 19:42 o 01:28:15' : 'Ex: 19:42 ou 01:28:15';
  if (badge.metricType === 'PACE_ASC') return `${prefix}04:15`;
  if (badge.unitLabel === 'W') return `${prefix}280`;
  if (badge.unitLabel === 'kg') return `${prefix}120`;
  if (badge.unitLabel === 'km/h') return `${prefix}34.5`;
  if (badge.unitLabel === 'reps') return `${prefix}25`;
  return `${prefix}50 (${badge.unitLabel || ''})`;
};

export default function BadgesView({ athleteId = 1, refreshTrigger = 0, onRecordsUpdated }) {
  const { t, L, lang } = useI18n();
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
      if (!res.ok) throw new Error(L('Falha ao carregar conquistas', 'Failed to load achievements', 'Error al cargar los logros'));
      const json = await res.json();
      setData(json);
      if (isReeval && onRecordsUpdated) onRecordsUpdated();
    } catch (err) {
      setError(err.message || L('Erro ao carregar badges.', 'Error loading badges.', 'Error al cargar insignias.'));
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
      setManualError(L('Informe o valor da sua marca.', 'Enter your mark value.', 'Ingresa el valor de tu marca.'));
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
      if (!res.ok) throw new Error(json.message || L('Erro ao salvar marca', 'Failed to save mark', 'Error al guardar la marca'));
      setData(json);
      setEditingBadge(null);
      if (onRecordsUpdated) onRecordsUpdated();
    } catch (err) {
      setManualError(err.message || L('Falha ao salvar marca.', 'Failed to save mark.', 'Error al guardar la marca.'));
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
      if (!res.ok) throw new Error(L('Falha ao limpar marca', 'Failed to clear mark', 'Error al borrar la marca'));
      const json = await res.json();
      setData(json);
      if (onRecordsUpdated) onRecordsUpdated();
    } catch (err) {
      setError(err.message || L('Erro ao limpar marca.', 'Error clearing mark.', 'Error al borrar la marca.'));
    }
  };

  const filteredBadges = useMemo(() => {
    const list = data?.badges || [];
    return list
      .filter((b) => {
        if (activeCategory !== 'ALL' && b.category !== activeCategory) return false;
        if (statusFilter === 'UNLOCKED' && !b.unlocked) return false;
        if (statusFilter === 'LOCKED' && b.unlocked) return false;
        return true;
      })
      .sort((a, b) => {
        const rankA = BADGE_SEQUENCE_RANK[a.badgeKey];
        const rankB = BADGE_SEQUENCE_RANK[b.badgeKey];
        if (rankA != null && rankB != null) return rankA - rankB;
        if (rankA != null) return -1;
        if (rankB != null) return 1;
        const tierDiff = (TIER_ORDER[a.tier] ?? 99) - (TIER_ORDER[b.tier] ?? 99);
        if (tierDiff !== 0) return tierDiff;
        return Number(a.xp || 0) - Number(b.xp || 0);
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
  const rawLevelName = data?.levelName || 'Iniciante';
  const levelName = (lang === 'en' || lang === 'es')
    ? (BADGE_RANK_LABELS[rawLevelName]?.[lang] || rawLevelName)
    : rawLevelName;
  const nextLevelXp = data?.nextLevelXp || 500;
  const prevLevelXp = (level - 1) * 500;
  const levelSpan = Math.max(1, nextLevelXp - prevLevelXp);
  const levelPct = Math.min(100, Math.max(0, Math.round(((xpTotal - prevLevelXp) / levelSpan) * 100)));
  const unlockedCount = data?.unlockedCount || 0;
  const totalCount = data?.totalCount || 0;

  return (
    <div className="max-w-[1720px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5">
      {/* 1. Hero Banner de Badges + Nível + XP */}
      <div className="p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-start sm:items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#111827] dark:bg-[#1E293B] border-2 border-[#F97316] flex flex-col items-center justify-center text-[#F97316] shrink-0 shadow-md">
            <span className="text-[9px] font-['IBM_Plex_Mono'] font-bold uppercase leading-none text-slate-400">
              {L('NVL', 'LVL', 'NVL')}
            </span>
            <span className="text-2xl font-black font-['Outfit'] leading-none mt-0.5">{level}</span>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-2xl font-bold font-['Outfit'] text-[#111827] dark:text-white">
                {t('badges.title')}
              </h1>
              <span className="bg-[#F97316] text-white text-[10px] font-['IBM_Plex_Mono'] font-extrabold px-2 py-0.5 rounded uppercase">
                {levelName} • {xpTotal} XP
              </span>
              <span className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 text-[10px] font-['IBM_Plex_Mono'] font-extrabold px-2 py-0.5 rounded">
                {t('badges.unlocked', { unlocked: unlockedCount, total: totalCount })}
              </span>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              {t('badges.subtitle')}
            </p>

            <div className="flex items-center gap-3 max-w-md pt-0.5">
              <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700">
                <div
                  className="h-full bg-gradient-to-r from-[#F97316] to-amber-400 rounded-full transition-all duration-500"
                  style={{ width: `${levelPct}%` }}
                />
              </div>
              <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap">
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
        <div className="p-3.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-200 rounded-xl text-xs font-semibold">
          {error}
        </div>
      )}

      {/* 2. Barra de Filtros por Categoria e Status */}
      <div className="bg-white dark:bg-[#111827] p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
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
                    ? 'bg-[#111827] dark:bg-[#F97316] text-[#F97316] dark:text-white shadow-2xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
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
            { id: 'ALL', label: L(`Todas (${totalCount})`, `All (${totalCount})`, `Todas (${totalCount})`) },
            { id: 'UNLOCKED', label: L(`Conquistadas (${unlockedCount})`, `Unlocked (${unlockedCount})`, `Obtenidas (${unlockedCount})`) },
            { id: 'LOCKED', label: L(`Não Obtidas (${Math.max(0, totalCount - unlockedCount)})`, `Locked (${Math.max(0, totalCount - unlockedCount)})`, `Bloqueadas (${Math.max(0, totalCount - unlockedCount)})`) }
          ].map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStatusFilter(st.id)}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                statusFilter === st.id
                  ? 'bg-[#F97316] text-white shadow-2xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3. Grade Unificada de Badges */}
      {filteredBadges.length === 0 ? (
        <div className="bg-white dark:bg-[#111827] p-10 rounded-2xl border border-slate-200 dark:border-slate-800 text-center text-slate-400 dark:text-slate-500 font-['IBM_Plex_Mono'] text-xs">
          {L('Nenhuma badge encontrada neste filtro.', 'No badges found in this filter.', 'No se encontraron insignias en este filtro.')}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredBadges.map((badge) => {
            const tier = TIER_STYLES[badge.tier] || TIER_STYLES.BRONZE;
            const tierLabel = BADGE_TIER_LABELS[badge.tier]?.[lang] || tier.label;
            const isUnlocked = Boolean(badge.unlocked);
            const isTriBadge = Object.prototype.hasOwnProperty.call(TRIATHLON_EMBLEM_META, badge.badgeKey);
            const triDistTag = TRIATHLON_EMBLEM_META[badge.badgeKey];
            const translatedPair = BADGE_TRANSLATIONS[lang]?.[badge.badgeKey];
            const badgeTitle = translatedPair?.[0] || badge.title;
            const badgeObjective = translatedPair?.[1] || badge.objectiveText;
            const progressText = formatBadgeProgress(badge, lang);

            return (
              <div
                key={badge.badgeKey}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-all ${
                  isUnlocked
                    ? `bg-white dark:bg-[#111827] ${tier.cardAccent} shadow-xs hover:shadow-md`
                    : 'bg-slate-100/90 dark:bg-[#111827]/70 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 grayscale opacity-80'
                }`}
              >
                {/* Topo: Medalha + Nível + XP + Título */}
                <div className="flex items-start gap-3">
                  <div
                    className={`w-14 h-14 rounded-2xl border-2 flex items-center justify-center shrink-0 relative ${
                      isUnlocked
                        ? `${tier.emblem} shadow-md`
                        : 'bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {isTriBadge ? (
                      <div className="flex flex-col items-center justify-center leading-none">
                        <GoogleIcon name="pool" filled={isUnlocked} style={{ fontSize: '15px', lineHeight: 1 }} />
                        <div className="flex items-center justify-center gap-1 mt-0.5">
                          <GoogleIcon name="directions_bike" filled={isUnlocked} style={{ fontSize: '15px', lineHeight: 1 }} />
                          <GoogleIcon name="directions_run" filled={isUnlocked} style={{ fontSize: '15px', lineHeight: 1 }} />
                        </div>
                      </div>
                    ) : (
                      <GoogleIcon name={badge.icon} filled={isUnlocked} className="w-7 h-7" />
                    )}
                    {triDistTag && (
                      <span
                        className={`absolute -top-2 left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded-full text-[8px] font-extrabold tracking-tight tabular-nums border shadow-xs leading-tight whitespace-nowrap ${
                          isUnlocked
                            ? 'bg-[#111827] text-[#FB923C] border-orange-300/80'
                            : 'bg-slate-600 dark:bg-slate-700 text-white border-slate-200 dark:border-slate-600'
                        }`}
                      >
                        {triDistTag}
                      </span>
                    )}
                    {!isUnlocked && (
                      <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-slate-600 dark:bg-slate-700 text-white flex items-center justify-center border-2 border-slate-100 dark:border-[#111827]">
                        <Lock className="w-3 h-3" />
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span
                        className={`text-[9px] font-['IBM_Plex_Mono'] font-extrabold px-1.5 py-0.5 rounded border ${
                          isUnlocked ? tier.pill : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {tierLabel}
                      </span>
                      <span
                        className={`text-[10px] font-['IBM_Plex_Mono'] font-bold ${
                          isUnlocked ? 'text-[#EA580C] dark:text-orange-400' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        +{badge.xp} XP
                      </span>
                    </div>

                    <h3
                      className={`text-sm font-bold font-['Outfit'] leading-snug mt-1 ${
                        isUnlocked ? 'text-[#111827] dark:text-white' : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {badgeTitle}
                    </h3>
                  </div>
                </div>

                {/* Melhor Marca Pessoal (quando a badge representa também um RP) */}
                {badge.hasRecord && badge.bestMarkDisplay && (
                  <div className="px-3 py-2 rounded-xl bg-orange-50/70 dark:bg-orange-950/35 border border-orange-200/80 dark:border-orange-500/35 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[9px] font-['IBM_Plex_Mono'] font-bold uppercase text-orange-700 dark:text-orange-300">
                        {L('Melhor Marca', 'Personal Best', 'Mejor Marca')}
                      </div>
                      <div className="text-lg font-black font-['Outfit'] text-[#111827] dark:text-white leading-tight">
                        {badge.bestMarkDisplay}
                      </div>
                    </div>
                    {badge.previousMarkDisplay && (
                      <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                        {L('era', 'was', 'era')} {badge.previousMarkDisplay}
                      </span>
                    )}
                  </div>
                )}

                {/* Objetivo para conquistar */}
                <div
                  className={`p-2.5 rounded-xl border text-xs leading-relaxed ${
                    isUnlocked
                      ? 'bg-slate-50 dark:bg-[#1E293B] border-slate-100 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      : 'bg-slate-200/60 dark:bg-[#1E293B]/60 border-slate-300/70 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <div className="text-[9px] font-['IBM_Plex_Mono'] font-bold uppercase tracking-wider mb-0.5 opacity-75">
                    {L('Objetivo para conquistar:', 'How to unlock:', 'Objetivo para lograr:')}
                  </div>
                  <p className="font-medium">{badgeObjective}</p>
                </div>

                {/* Progresso e Ações */}
                <div className="space-y-1.5 pt-0.5 font-['IBM_Plex_Mono']">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className={isUnlocked ? 'text-emerald-700 dark:text-emerald-400 font-bold' : 'text-slate-500 dark:text-slate-400 font-semibold'}>
                      {progressText}
                    </span>
                    <span className={isUnlocked ? 'text-emerald-700 dark:text-emerald-400 font-extrabold' : 'text-slate-500 dark:text-slate-400 font-bold'}>
                      {badge.progressPct}%
                    </span>
                  </div>

                  <div className={`w-full h-2 rounded-full overflow-hidden ${isUnlocked ? 'bg-emerald-100 dark:bg-emerald-950/60' : 'bg-slate-200 dark:bg-slate-800'}`}>
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isUnlocked ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-slate-600'
                      }`}
                      style={{ width: `${badge.progressPct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between pt-1 text-[10px] gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isUnlocked ? (
                        <>
                          <span className="inline-flex items-center gap-1 font-extrabold text-emerald-700 dark:text-emerald-400">
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                            {L('CONQUISTADA', 'UNLOCKED', 'OBTENIDA')}
                          </span>
                          {badge.unlockedDate && (
                            <span className="text-slate-400 dark:text-slate-500">{formatDateByLang(badge.unlockedDate, lang)}</span>
                          )}
                        </>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500 font-bold truncate">
                          {L('BLOQUEADA', 'LOCKED', 'BLOQUEADA')}
                        </span>
                      )}
                    </div>

                    {badge.supportsManualRecord && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openManualModal(badge)}
                          className={`px-2 py-0.5 rounded font-bold border transition cursor-pointer inline-flex items-center gap-0.5 ${
                            isUnlocked
                              ? 'bg-slate-100 dark:bg-slate-800 hover:bg-orange-50 dark:hover:bg-orange-500/15 text-slate-600 dark:text-slate-300 hover:text-[#EA580C] dark:hover:text-orange-300 border-slate-200 dark:border-slate-700'
                              : 'bg-white dark:bg-[#1E293B] hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                          }`}
                          title={
                            badge.bestMarkDisplay
                              ? L('Atualizar marca manualmente', 'Update mark manually', 'Actualizar marca manualmente')
                              : L('Registrar marca manualmente', 'Log mark manually', 'Registrar marca manualmente')
                          }
                        >
                          <Plus className="w-3 h-3" />
                          {badge.bestMarkDisplay
                            ? L('Editar', 'Edit', 'Editar')
                            : L('Registrar', 'Log Mark', 'Registrar')}
                        </button>
                        {badge.manualEntry && badge.recordId && (
                          <button
                            type="button"
                            onClick={() => handleClearManualRecord(badge.recordId)}
                            className="p-0.5 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
                            title={L('Limpar marca manual', 'Clear manual mark', 'Borrar marca manual')}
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
        <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-4">
          <div className="bg-white dark:bg-[#111827] rounded-t-3xl md:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-md w-full p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:pb-5 space-y-4 efra-bottom-sheet">
            <div className="md:hidden flex justify-center -mt-2 pb-1">
              <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold uppercase text-[#F97316]">
                  {L('Registrar Marca na Badge', 'Log Personal Best on Badge', 'Registrar Marca en Insignia')}
                </div>
                <h3 className="text-lg font-bold font-['Outfit'] text-[#111827] dark:text-white">
                  {BADGE_TRANSLATIONS[lang]?.[editingBadge.badgeKey]?.[0] || editingBadge.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingBadge(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveManual} className="space-y-3">
              <div>
                <label className="block text-xs font-bold font-['IBM_Plex_Mono'] text-slate-600 dark:text-slate-300 mb-1">
                  {L('Valor / Marca Obtida', 'Mark / Value Achieved', 'Valor / Marca Obtenida')} ({editingBadge.unitLabel || editingBadge.unit})
                </label>
                <input
                  type="text"
                  value={manualValue}
                  onChange={(e) => setManualValue(e.target.value)}
                  placeholder={getPlaceholderForBadge(editingBadge, lang)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-base sm:text-sm font-medium focus:outline-hidden focus:border-[#F97316]"
                  autoFocus
                />
                {editingBadge.bestMarkDisplay && (
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                    {L('Marca atual:', 'Current mark:', 'Marca actual:')} <strong className="text-slate-600 dark:text-slate-300">{editingBadge.bestMarkDisplay}</strong>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold font-['IBM_Plex_Mono'] text-slate-600 dark:text-slate-300 mb-1">
                  {L('Data da Conquista', 'Date Achieved', 'Fecha del Logro')}
                </label>
                <input
                  type="date"
                  value={manualDate}
                  onChange={(e) => setManualDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-[#111827] dark:text-white text-base sm:text-sm font-medium focus:outline-hidden focus:border-[#F97316]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold font-['IBM_Plex_Mono'] text-slate-600 dark:text-slate-300 mb-1">
                  {L('Observações (opcional)', 'Notes (optional)', 'Observaciones (opcional)')}
                </label>
                <input
                  type="text"
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  placeholder={L('Ex: Prova oficial, treino de tiro, academia...', 'e.g.: Official race, track session, gym...', 'Ej.: Carrera oficial, serie en pista, gimnasio...')}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-base sm:text-sm font-medium focus:outline-hidden focus:border-[#F97316]"
                />
              </div>

              {manualError && (
                <div className="p-2.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-200 rounded-lg text-xs font-semibold">
                  {manualError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingBadge(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  {L('Cancelar', 'Cancel', 'Cancelar')}
                </button>
                <button
                  type="submit"
                  disabled={savingManual}
                  className="px-5 py-2 rounded-xl text-xs font-extrabold text-white bg-[#F97316] hover:bg-[#EA580C] cursor-pointer disabled:opacity-50"
                >
                  {savingManual
                    ? L('Salvando...', 'Saving...', 'Guardando...')
                    : L('Salvar Marca', 'Save Mark', 'Guardar Marca')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
