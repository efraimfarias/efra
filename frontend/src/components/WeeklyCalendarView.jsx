import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Plus,
  RefreshCw,
  Share2,
  Activity,
  Heart,
  Wind,
  Clock,
  Check,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Circle,
  TrendingUp,
  Cpu,
  Compass,
  Flame,
  Zap,
  Footprints,
  Bike,
  Waves,
  Dumbbell,
  Gauge,
  Timer,
  HeartPulse,
  Route,
  Ruler,
  Trophy
} from './GoogleIcon';

import GoogleIcon from './GoogleIcon';
import CalendarControlBar, { CalendarPeriodBar } from './CalendarControlBar';
import WorkoutGuideButton from './workout/WorkoutGuideButton';
import {
  getModalitySchema,
  matchesModalityFilter,
  parseJsonSafe
} from '../schemas/modalitySchema';
import { useI18n } from '../i18n/I18nContext';

// Helper para obter meta da modalidade (imagem/ícone centro superior e cores) via Schema
const getModalityMeta = (modality) => {
  const schema = getModalitySchema(modality);
  const { categoryMeta, modality: modEntry } = schema;
  return {
    label: modEntry.label.toUpperCase(),
    iconComponent: <GoogleIcon name={modEntry.icon} className={`w-6 h-6 ${categoryMeta.accentText}`} />,
    bg: categoryMeta.accentBg,
    badgeBg: categoryMeta.badgeBg,
    border: categoryMeta.accentBorder,
    text: categoryMeta.accentText,
    borderAccent: categoryMeta.borderTop,
    schema
  };
};

const formatClockDuration = (minutes, seconds, fallback = '--:--:--', alwaysShowHours = false) => {
  const totalSec =
    seconds != null && Number(seconds) > 0
      ? Math.round(Number(seconds))
      : minutes != null && Number(minutes) > 0
        ? Math.round(Number(minutes) * 60)
        : 0;

  if (totalSec <= 0) return fallback;

  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;

  if (h > 0 || alwaysShowHours) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const normalizePaceDisplay = (pace, defaultUnit) => {
  if (pace == null) return null;
  const cleaned = String(pace).replace(/\s+\//g, '/').trim();
  if (!cleaned || cleaned === '-' || /^0+(?:[:.,]0+)?(?:\s*\/.*)?$/.test(cleaned)) return null;
  return cleaned.includes('/') ? cleaned : `${cleaned}${defaultUnit}`;
};

const getShortIntensityLabel = (w, L = (p) => p) => {
  const zone = String(w.plannedHeartRateZone || '').toUpperCase();
  const sType = String(w.sessionType || '').toUpperCase();
  if (zone.includes('1') || sType.includes('REGEN') || sType.includes('LEVE')) return L('Leve', 'Easy', 'Suave');
  if (zone.includes('2') || sType.includes('BASE') || sType.includes('LONGO')) return L('Base', 'Base', 'Base');
  if (zone.includes('3') || sType.includes('TEMPO') || sType.includes('MODERAD')) return L('Mod.', 'Mod.', 'Mod.');
  if (zone.includes('4') || zone.includes('5') || sType.includes('INTERV') || sType.includes('TIRO') || sType.includes('FORTE') || sType.includes('HIIT')) return L('Forte', 'Hard', 'Fuerte');
  if (w.plannedBorgLabel) {
    const firstWord = String(w.plannedBorgLabel).trim().split(/\s+/)[0];
    return firstWord.charAt(0).toUpperCase() + firstWord.slice(1).toLowerCase();
  }
  if (w.plannedHeartRateBpm != null) return `${w.plannedHeartRateBpm} bpm`;
  return zone ? zone.replace(/ZONA\s*/i, 'Z') : L('Base', 'Base', 'Base');
};

// Helper schema-driven para o card compacto (color-coded) do calendário semanal
const getCompactWorkoutCardData = (w, exactDayDate, todayIso, L = (p) => p) => {
  const schema = getModalitySchema(w.modality);
  const group = schema.id;

  const hasDistActual = w.actualDistanceKm != null && Number(w.actualDistanceKm) > 0;
  const hasDurActual =
    (w.actualDurationMinutes != null && Number(w.actualDurationMinutes) > 0) ||
    (w.actualDurationSeconds != null && Number(w.actualDurationSeconds) > 0);

  const hasActualMetrics =
    hasDistActual ||
    hasDurActual ||
    w.actualDistanceKm === 0 ||
    w.actualDurationMinutes === 0 ||
    Boolean(w.actualPace) ||
    (w.actualHeartRateAvg != null && Number(w.actualHeartRateAvg) > 0) ||
    (w.actualPowerWatts != null && Number(w.actualPowerWatts) > 0);

  const hasPositiveActual =
    hasDistActual ||
    hasDurActual ||
    Boolean(w.actualPace) ||
    (w.actualHeartRateAvg != null && Number(w.actualHeartRateAvg) > 0) ||
    (w.actualPowerWatts != null && Number(w.actualPowerWatts) > 0);

  // Calcula razão realizado/planejado para classificar as faixas:
  // Vermelho: não fez ou < 20% | Amarelo: >= 20% e < 100% | Verde: 100%..120% | Laranja-avermelhado: > 120% (ALERTA)
  let ratio = null;
  if (w.plannedDistanceKm != null && Number(w.plannedDistanceKm) > 0 && w.actualDistanceKm != null) {
    ratio = Number(w.actualDistanceKm) / Number(w.plannedDistanceKm);
  } else if (w.plannedDurationMinutes != null && Number(w.plannedDurationMinutes) > 0) {
    const actMin =
      w.actualDurationMinutes != null
        ? Number(w.actualDurationMinutes)
        : (w.actualDurationSeconds != null ? Number(w.actualDurationSeconds) / 60 : null);
    if (actMin != null) {
      ratio = actMin / Number(w.plannedDurationMinutes);
    }
  }

  const isExplicitlyExecuted = w.status === 'COMPLETED' || w.status === 'PARTIAL' || hasPositiveActual;
  const hasRealized = isExplicitlyExecuted || (hasActualMetrics && ratio !== null);

  let cardState = 'PLANNED';
  if (ratio !== null) {
    if (ratio > 1.2) {
      cardState = 'OVER_ALERT';
    } else if (ratio < 0.2) {
      cardState = 'MISSED';
    } else if (ratio < 0.99 || w.status === 'PARTIAL') {
      cardState = 'PARTIAL';
    } else {
      cardState = 'COMPLETED';
    }
  } else if (w.status === 'MISSED') {
    cardState = 'MISSED';
  } else if (w.status === 'PARTIAL') {
    cardState = 'PARTIAL';
  } else if (w.status === 'COMPLETED') {
    cardState = 'COMPLETED';
  } else if (exactDayDate < todayIso && !hasPositiveActual) {
    cardState = 'MISSED';
  } else if (hasPositiveActual) {
    cardState = 'COMPLETED';
  }

  const completionPct = ratio !== null ? Math.round(ratio * 100) : null;
  const isPartialZero = cardState === 'PARTIAL';

  // Row 1: Distância / Blocos
  let planDist = w.plannedDistanceKm != null ? `${formatKm(w.plannedDistanceKm)} km` : '0 km';
  let actDist = '--';
  if (group === 'GYM_STRENGTH' && (w.plannedDistanceKm == null || w.plannedDistanceKm === 0)) {
    const blocks = parseJsonSafe(w.strengthBlocksJson, []);
    if (blocks.length > 0) planDist = `${blocks.length} bloc.`;
  }
  if (hasRealized) {
    if (w.actualDistanceKm != null) {
      const n = Number(w.actualDistanceKm);
      actDist = n === 0 ? '0 km' : `${n.toFixed(1)} km`;
    } else if (isPartialZero) {
      actDist = '0 km';
    } else if (group === 'GYM_STRENGTH' && w.status === 'COMPLETED') {
      actDist = planDist;
    }
  }

  // Row 2: Duração (H:MM:SS)
  const planDur = formatClockDuration(w.plannedDurationMinutes, null, '0:00:00', true);
  const actDur = hasRealized
    ? formatClockDuration(w.actualDurationMinutes, w.actualDurationSeconds, isPartialZero ? '0:00:00' : '--:--:--', false)
    : '--:--:--';

  // Row 3: Pace / Velocidade / Potência / RPE
  let planPace = '--/km';
  let actPace = '--/km';
  if (group === 'SWIMMING') {
    planPace = normalizePaceDisplay(w.plannedPace, '/100m') || (w.plannedBorgScale != null ? `RPE ${w.plannedBorgScale}` : '--/100m');
    actPace = hasRealized ? (normalizePaceDisplay(w.actualPace, '/100m') || '--/100m') : '--/100m';
  } else if (group === 'CYCLING') {
    planPace = (w.plannedAvgSpeedKmh != null && Number(w.plannedAvgSpeedKmh) > 0)
      ? `${w.plannedAvgSpeedKmh}km/h`
      : (w.plannedPowerWatts != null && Number(w.plannedPowerWatts) > 0
        ? `${w.plannedPowerWatts}W`
        : (w.plannedBorgScale != null ? `RPE ${w.plannedBorgScale}` : '-- km/h'));
    actPace = hasRealized
      ? ((w.actualAvgSpeedKmh != null && Number(w.actualAvgSpeedKmh) > 0)
        ? `${w.actualAvgSpeedKmh}km/h`
        : (w.actualPowerWatts != null && Number(w.actualPowerWatts) > 0 ? `${w.actualPowerWatts}W` : '-- km/h'))
      : '-- km/h';
  } else if (group === 'GYM_STRENGTH') {
    planPace = w.plannedBorgScale != null ? `RPE ${w.plannedBorgScale}` : L('Força / Core', 'Strength / Core', 'Fuerza / Core');
    actPace = hasRealized ? (w.actualRpe != null ? `RPE ${w.actualRpe}` : '--') : '--';
  } else {
    planPace = normalizePaceDisplay(w.plannedPace, '/km')
      || (w.plannedPowerWatts != null && Number(w.plannedPowerWatts) > 0
        ? `${w.plannedPowerWatts}W`
        : (w.plannedBorgScale != null ? `RPE ${w.plannedBorgScale}` : '--/km'));
    actPace = hasRealized
      ? (normalizePaceDisplay(w.actualPace, '/km')
        || (w.actualPowerWatts != null && Number(w.actualPowerWatts) > 0 ? `${w.actualPowerWatts}W` : '--/km'))
      : '--/km';
  }

  // Row 4: Intensidade (Esq) e FC Real (Dir)
  const planIntensity = getShortIntensityLabel(w, L);
  let actHr = '-- bpm';
  if (hasRealized) {
    if (w.actualHeartRateAvg != null) {
      actHr = `${w.actualHeartRateAvg} bpm`;
    } else if (w.heartRate != null) {
      actHr = `${w.heartRate} bpm`;
    } else if (isPartialZero && w.plannedHeartRateZone) {
      actHr = String(w.plannedHeartRateZone).replace(/ZONA\s*/i, 'Z');
    }
  }

  // Delta de distância para exibir chip compacto (ex: +200m, -1.0 km)
  let deltaLabel = null;
  if (hasRealized && w.plannedDistanceKm != null && Number(w.plannedDistanceKm) > 0 && w.actualDistanceKm != null) {
    const diffKm = Number(w.actualDistanceKm) - Number(w.plannedDistanceKm);
    if (Math.abs(diffKm) >= 0.05) {
      const sign = diffKm > 0 ? '+' : '';
      deltaLabel = Math.abs(diffKm) < 1
        ? `${sign}${Math.round(diffKm * 1000)}m`
        : `${sign}${diffKm.toFixed(1)} km`;
    }
  }

  // Dados extras para o footer criativo do card (Carga, Adesão, Elevação, Cadência, Sinais)
  const adherencePct =
    completionPct !== null
      ? Math.min(100, Math.max(0, completionPct))
      : cardState === 'COMPLETED'
        ? 100
        : cardState === 'PARTIAL'
          ? 50
          : 0;
  const tssValue = hasRealized ? (w.actualTss ?? w.plannedTss) : w.plannedTss;
  const rpeValue = hasRealized ? (w.actualRpe ?? w.plannedBorgScale) : w.plannedBorgScale;
  const elevValue = hasRealized ? (w.actualElevationGainM ?? w.plannedElevationGainM) : w.plannedElevationGainM;
  const cadenceValue = hasRealized ? (w.actualCadence ?? w.plannedCadence) : w.plannedCadence;
  const cadenceUnit = group === 'CYCLING' ? 'rpm' : (group === 'RUN_WALK' ? 'spm' : '');
  const stagesCount = [w.stage1Title, w.stage2Title, w.stage3Title].filter((s) => s && String(s).trim()).length;
  const hasFeedbackNote = Boolean(w.athleteFeedbackNotes && String(w.athleteFeedbackNotes).trim());
  const hasPrevention = Boolean(w.preventionFlag);
  const isAi = Boolean(w.aiEngineVersion || w.autoAdjustSuggested || w.autoAdjustApplied);

  return {
    schema,
    cardState,
    completionPct,
    adherencePct,
    hasRealized,
    planDist,
    actDist,
    planDur,
    actDur,
    planPace,
    actPace,
    planIntensity,
    actHr,
    deltaLabel,
    tssValue,
    rpeValue,
    elevValue,
    cadenceValue,
    cadenceUnit,
    stagesCount,
    hasFeedbackNote,
    hasPrevention,
    isAi
  };
};

const PT_MONTHS_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

const FEEDBACK_FACES = [
  {
    value: 1,
    label: 'Ruim',
    labelEn: 'Poor',
    labelEs: 'Malo',
    shortLabel: 'Ruim',
    shortLabelEn: 'Poor',
    shortLabelEs: 'Malo',
    icon: 'sentiment_very_dissatisfied',
    idleClass: 'text-rose-400 bg-rose-50/45 dark:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/20',
    colorClass: 'text-rose-600 dark:text-rose-300 bg-rose-100 dark:bg-rose-500/25 ring-2 ring-rose-300 dark:ring-rose-500/50',
    cornerClass: 'text-rose-700 dark:text-rose-300 bg-white/95 dark:bg-slate-900/90 ring-1 ring-rose-200 dark:ring-rose-700/60 shadow-xs'
  },
  {
    value: 2,
    label: 'Mais ou menos',
    labelEn: 'So-so',
    labelEs: 'Regular',
    shortLabel: 'Médio',
    shortLabelEn: 'So-so',
    shortLabelEs: 'Reg.',
    icon: 'sentiment_dissatisfied',
    idleClass: 'text-orange-400 bg-orange-50/45 dark:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-300 hover:bg-orange-50 dark:hover:bg-orange-500/20',
    colorClass: 'text-orange-600 dark:text-orange-300 bg-orange-100 dark:bg-orange-500/25 ring-2 ring-orange-300 dark:ring-orange-500/50',
    cornerClass: 'text-orange-700 dark:text-orange-300 bg-white/95 dark:bg-slate-900/90 ring-1 ring-orange-200 dark:ring-orange-700/60 shadow-xs'
  },
  {
    value: 3,
    label: 'Ok',
    labelEn: 'Ok',
    labelEs: 'Ok',
    shortLabel: 'Ok',
    shortLabelEn: 'Ok',
    shortLabelEs: 'Ok',
    icon: 'sentiment_neutral',
    idleClass: 'text-amber-500 dark:text-amber-400 bg-amber-50/45 dark:bg-amber-500/10 hover:text-amber-600 dark:hover:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/20',
    colorClass: 'text-amber-600 dark:text-amber-300 bg-amber-100 dark:bg-amber-500/25 ring-2 ring-amber-300 dark:ring-amber-500/50',
    cornerClass: 'text-amber-700 dark:text-amber-300 bg-white/95 dark:bg-slate-900/90 ring-1 ring-amber-200 dark:ring-amber-700/60 shadow-xs'
  },
  {
    value: 4,
    label: 'Bom',
    labelEn: 'Good',
    labelEs: 'Bueno',
    shortLabel: 'Bom',
    shortLabelEn: 'Good',
    shortLabelEs: 'Bien',
    icon: 'sentiment_satisfied',
    idleClass: 'text-emerald-500 dark:text-emerald-400 bg-emerald-50/45 dark:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-500/20',
    colorClass: 'text-emerald-600 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-500/25 ring-2 ring-emerald-300 dark:ring-emerald-500/50',
    cornerClass: 'text-emerald-700 dark:text-emerald-300 bg-white/95 dark:bg-slate-900/90 ring-1 ring-emerald-200 dark:ring-emerald-700/60 shadow-xs'
  },
  {
    value: 5,
    label: 'Muito bom',
    labelEn: 'Great',
    labelEs: 'Muy bueno',
    shortLabel: 'Ótimo',
    shortLabelEn: 'Great',
    shortLabelEs: 'Genial',
    icon: 'sentiment_very_satisfied',
    idleClass: 'text-teal-600 dark:text-teal-400 bg-teal-50/50 dark:bg-teal-500/10 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-500/20',
    colorClass: 'text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-500/25 ring-2 ring-emerald-400 dark:ring-emerald-500/60',
    cornerClass: 'text-emerald-800 dark:text-emerald-300 bg-white/95 dark:bg-slate-900/90 ring-1 ring-emerald-200 dark:ring-emerald-700/60 shadow-xs'
  }
];

const CARD_STATE_THEMES = {
  COMPLETED: {
    headerBg: 'bg-gradient-to-br from-emerald-100 via-emerald-200/70 to-teal-100 dark:from-emerald-950/90 dark:via-emerald-900/65 dark:to-teal-950/85 text-emerald-950 dark:text-emerald-100 border-b border-emerald-200/90 dark:border-emerald-800/75',
    medallionRing: 'ring-emerald-300/80 dark:ring-emerald-700/60',
    medallionIcon: 'text-emerald-700 dark:text-emerald-400',
    cornerBtn: 'bg-white/80 dark:bg-slate-900/80 hover:bg-white dark:hover:bg-slate-800 text-emerald-800 dark:text-emerald-300 border border-emerald-300/80 dark:border-emerald-700/70 shadow-2xs',
    unratedFeedbackBtn: 'bg-white/80 dark:bg-slate-900/80 hover:bg-white dark:hover:bg-slate-800 text-emerald-700/80 dark:text-emerald-400 hover:text-emerald-900 dark:hover:text-emerald-200 border border-emerald-300/80 dark:border-emerald-700/70 shadow-2xs'
  },
  PARTIAL: {
    headerBg: 'bg-gradient-to-br from-amber-100 via-amber-200/65 to-yellow-100 dark:from-amber-950/85 dark:via-amber-900/55 dark:to-yellow-950/75 text-amber-950 dark:text-amber-100 border-b border-amber-200/90 dark:border-amber-800/70',
    medallionRing: 'ring-amber-300/80 dark:ring-amber-700/60',
    medallionIcon: 'text-amber-700 dark:text-amber-400',
    cornerBtn: 'bg-white/80 dark:bg-slate-900/80 hover:bg-white dark:hover:bg-slate-800 text-amber-800 dark:text-amber-300 border border-amber-300/80 dark:border-amber-700/70 shadow-2xs',
    unratedFeedbackBtn: 'bg-white/80 dark:bg-slate-900/80 hover:bg-white dark:hover:bg-slate-800 text-amber-700/80 dark:text-amber-400 hover:text-amber-900 dark:hover:text-amber-200 border border-amber-300/80 dark:border-amber-700/70 shadow-2xs'
  },
  OVER_ALERT: {
    headerBg: 'bg-gradient-to-br from-orange-100 via-orange-200/80 to-rose-200/75 dark:from-orange-950/90 dark:via-orange-900/65 dark:to-rose-950/80 text-[#9A3412] dark:text-orange-200 border-b border-orange-300/80 dark:border-orange-800/70',
    medallionRing: 'ring-orange-300/85 dark:ring-orange-700/60',
    medallionIcon: 'text-[#C2410C] dark:text-orange-400',
    cornerBtn: 'bg-white/80 dark:bg-slate-900/80 hover:bg-white dark:hover:bg-slate-800 text-[#C2410C] dark:text-orange-300 border border-orange-300/85 dark:border-orange-700/70 shadow-2xs',
    unratedFeedbackBtn: 'bg-white/80 dark:bg-slate-900/80 hover:bg-white dark:hover:bg-slate-800 text-[#EA580C] dark:text-orange-400 hover:text-[#9A3412] dark:hover:text-orange-200 border border-orange-300/85 dark:border-orange-700/70 shadow-2xs'
  },
  MISSED: {
    headerBg: 'bg-gradient-to-br from-rose-100 via-rose-200/70 to-red-100 dark:from-rose-950/90 dark:via-rose-900/60 dark:to-red-950/80 text-rose-950 dark:text-rose-100 border-b border-rose-200/90 dark:border-rose-800/70',
    medallionRing: 'ring-rose-300/80 dark:ring-rose-700/60',
    medallionIcon: 'text-rose-700 dark:text-rose-400',
    cornerBtn: 'bg-white/80 dark:bg-slate-900/80 hover:bg-white dark:hover:bg-slate-800 text-rose-700 dark:text-rose-300 border border-rose-300/80 dark:border-rose-700/70 shadow-2xs',
    unratedFeedbackBtn: 'bg-white/80 dark:bg-slate-900/80 hover:bg-white dark:hover:bg-slate-800 text-rose-700/80 dark:text-rose-400 hover:text-rose-900 dark:hover:text-rose-200 border border-rose-300/80 dark:border-rose-700/70 shadow-2xs'
  },
  PLANNED: {
    headerBg: 'bg-gradient-to-br from-slate-100 via-slate-100 to-slate-200/85 dark:from-slate-800/95 dark:via-slate-800/80 dark:to-slate-900/90 text-[#111827] dark:text-slate-100 border-b border-slate-200/80 dark:border-slate-700/80',
    medallionRing: 'ring-slate-300/90 dark:ring-slate-600/80',
    medallionIcon: 'text-[#111827] dark:text-slate-200',
    cornerBtn: 'bg-white/80 dark:bg-slate-900/80 hover:bg-white dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-[#111827] dark:hover:text-white border border-slate-300/80 dark:border-slate-700 shadow-2xs',
    unratedFeedbackBtn: 'bg-white/80 dark:bg-slate-900/80 hover:bg-white dark:hover:bg-slate-800 text-slate-500 dark:text-slate-300 hover:text-[#111827] dark:hover:text-white border border-slate-300/80 dark:border-slate-700 shadow-2xs'
  }
};

const getMondayOfWeek = (inputDate = new Date()) => {
  const d = new Date(inputDate.getFullYear(), inputDate.getMonth(), inputDate.getDate());
  const day = d.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMonday);
  return d;
};

const addDays = (date, days) => {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + days);
  return d;
};

const formatIsoDate = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const getIsoWeekNumber = (date) => {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
};

const formatWeekRangeLabel = (monday, months = PT_MONTHS_SHORT) => {
  const sunday = addDays(monday, 6);
  const startDay = String(monday.getDate()).padStart(2, '0');
  const endDay = String(sunday.getDate()).padStart(2, '0');
  const startMonth = months[monday.getMonth()];
  const endMonth = months[sunday.getMonth()];
  if (monday.getFullYear() !== sunday.getFullYear()) {
    return `${startDay} ${startMonth} ${monday.getFullYear()} - ${endDay} ${endMonth} ${sunday.getFullYear()}`;
  }
  return `${startDay} ${startMonth} - ${endDay} ${endMonth} ${sunday.getFullYear()}`;
};

const formatMinutesToHours = (totalMinutes) => {
  const mins = Math.max(0, Math.round(totalMinutes || 0));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
};

const getWorkoutCompletionRatio = (w) => {
  if (w.status === 'MISSED') return 0;
  const hasActualDur = w.actualDurationMinutes != null && w.actualDurationMinutes > 0;
  const hasActualDist = w.actualDistanceKm != null && w.actualDistanceKm > 0;

  if (w.status === 'PLANNED' && !hasActualDur && !hasActualDist) return 0;
  if (w.plannedDurationMinutes > 0 && w.actualDurationMinutes != null) {
    return Math.min(1, w.actualDurationMinutes / w.plannedDurationMinutes);
  }
  if (w.plannedDistanceKm > 0 && w.actualDistanceKm != null) {
    return Math.min(1, w.actualDistanceKm / w.plannedDistanceKm);
  }
  if (w.status === 'COMPLETED') return 1;
  if (w.status === 'PARTIAL') return 0.5;
  return 0;
};

const formatKm = (val) => {
  const num = Number(val || 0);
  return Number.isInteger(num) ? `${num}` : num.toFixed(1);
};

// 1. Altere o topo da função para receber o 'athleteId'
export default function WeeklyCalendarView({ athleteId, athleteData = null, refreshTrigger = 0, onSelectWorkout, onViewMonthly, onOpenAnamnesis, onOpenNewWorkout, onOpenEventPlanner, onOpenEventReplan }) {
  const { t, L, monthsShort, weekdaysFull } = useI18n();
  const [filterModality, setFilterModality] = useState('TODOS');
  const [filterStatus, setFilterStatus] = useState('TODOS');
  const [weekStartDate, setWeekStartDate] = useState(() => getMondayOfWeek(new Date()));
  const [days, setDays] = useState([]);
  const [weeklyDiagnosis, setWeeklyDiagnosis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [eventRefreshKey, setEventRefreshKey] = useState(0);
  const [error, setError] = useState('');
  const [draggingWorkout, setDraggingWorkout] = useState(null);
  const [dragOverDayIdx, setDragOverDayIdx] = useState(null);
  const [moveToast, setMoveToast] = useState('');
  const [openFeedbackWorkoutId, setOpenFeedbackWorkoutId] = useState(null);
  const [openStatusWorkoutId, setOpenStatusWorkoutId] = useState(null);
  const [athleteEvents, setAthleteEvents] = useState([]);

  useEffect(() => {
    if (openFeedbackWorkoutId == null && openStatusWorkoutId == null) return undefined;
    const handleOutsideClick = (e) => {
      if (!e.target.closest('[data-card-popover]')) {
        setOpenFeedbackWorkoutId(null);
        setOpenStatusWorkoutId(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
  return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [openFeedbackWorkoutId, openStatusWorkoutId]);

  const generateEmptyCalendar = useCallback((baseMonday) => {
    const dayNames = ["SEGUNDA", "TERÇA", "QUARTA", "QUINTA", "SEXTA", "SÁBADO", "DOMINGO"];
    const dayIds = ["seg", "ter", "qua", "qui", "sex", "sab", "dom"];
    const todayStr = new Date().toDateString();

    const mockDays = dayIds.map((id, i) => {
      const current = addDays(baseMonday, i);
      return {
        id: id,
        dateNum: current.getDate(),
        month: PT_MONTHS_SHORT[current.getMonth()],
        dayName: dayNames[i],
        isToday: current.toDateString() === todayStr,
        workouts: []
      };
    });
    setDays(mockDays);
  }, []);

  const fetchWeeklyWorkouts = useCallback(async () => {
    const startDateStr = formatIsoDate(weekStartDate);
    const weekNum = getIsoWeekNumber(weekStartDate);
    const weekYear = weekStartDate.getFullYear();

    try {
      const [weeklyRes, diagRes] = await Promise.all([
        fetch(`/api/workouts/calendar/weekly?athleteId=${athleteId}&startDate=${startDateStr}`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include'
        }),
        fetch(`/api/calendar/weekly?athleteId=${athleteId}&week=${weekNum}&year=${weekYear}`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include'
        }).catch(() => null)
      ]);

      if (weeklyRes.ok) {
        const data = await weeklyRes.json();
        if (Array.isArray(data) && data.length > 0) {
          setDays(data);
        } else {
          generateEmptyCalendar(weekStartDate);
        }
      } else {
        console.warn('Servidor respondeu com erro, gerando grid de segurança');
        generateEmptyCalendar(weekStartDate);
      }

      if (diagRes && diagRes.ok) {
        const diagData = await diagRes.json();
        setWeeklyDiagnosis(diagData?.weeklyDiagnosis || null);
      } else {
        setWeeklyDiagnosis(null);
      }
    } catch (err) {
      console.warn('Erro de conexão com a API, gerando grid de segurança local', err);
      generateEmptyCalendar(weekStartDate);
      setWeeklyDiagnosis(null);
    } finally {
      setLoading(false);
    }
  }, [athleteId, weekStartDate, generateEmptyCalendar]);

  useEffect(() => {
    fetchWeeklyWorkouts();
  }, [fetchWeeklyWorkouts, refreshTrigger]);

  const handlePrevWeek = () => {
    setWeekStartDate(prev => addDays(prev, -7));
  };

  const handleNextWeek = () => {
    setWeekStartDate(prev => addDays(prev, 7));
  };

  const handleGoToCurrentWeek = () => {
    setWeekStartDate(getMondayOfWeek(new Date()));
  };

  const handleMoveWorkoutToDate = useCallback(async (workout, targetDateIso, targetDayIdx = null) => {
    if (!workout || !targetDateIso) return;
    const currentWorkoutDate = workout.date || '';
    if (currentWorkoutDate === targetDateIso) return;

    const prevDaysSnapshot = days;
    const ptDays = ['SEGUNDA', 'TERÇA', 'QUARTA', 'QUINTA', 'SEXTA', 'SÁBADO', 'DOMINGO'];
    const weekStartIso = formatIsoDate(weekStartDate);
    const weekEndIso = formatIsoDate(addDays(weekStartDate, 6));
    const isInsideCurrentWeek = targetDateIso >= weekStartIso && targetDateIso <= weekEndIso;

    // Optimistic UI update inside current 7-day grid
    setDays((prev) =>
      prev.map((d, idx) => {
        const cleaned = (d.workouts || []).filter((item) => item.id !== workout.id);
        if (isInsideCurrentWeek && targetDayIdx === idx) {
          const movedWorkout = {
            ...workout,
            date: targetDateIso,
            dayOfWeek: ptDays[idx] || workout.dayOfWeek
          };
          return { ...d, workouts: [...cleaned, movedWorkout] };
        }
        return { ...d, workouts: cleaned };
      })
    );

    setDraggingWorkout(null);
    setDragOverDayIdx(null);

    try {
      const res = await fetch(`/api/workouts/${workout.id}/move`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ date: targetDateIso })
      });
      if (!res.ok) {
        throw new Error(L(`Erro ao mover treino (${res.status})`, `Error moving workout (${res.status})`, `Error al mover la sesión (${res.status})`));
      }

      const [y, m, dayPart] = targetDateIso.split('-');
      const localizedTargetDay = targetDayIdx != null ? (weekdaysFull[targetDayIdx] || ptDays[targetDayIdx]) : null;
      const targetLabel = localizedTargetDay
        ? `${localizedTargetDay} (${dayPart}/${m})`
        : `${dayPart}/${m}/${y}`;
      setMoveToast(L(`"${workout.title}" movido para ${targetLabel}`, `"${workout.title}" moved to ${targetLabel}`, `"${workout.title}" movido a ${targetLabel}`));
      setTimeout(() => setMoveToast(''), 3000);
      fetchWeeklyWorkouts();
    } catch (err) {
      setDays(prevDaysSnapshot);
      setError(err.message || L('Não foi possível mover o treino de dia.', 'Could not move workout to another day.', 'No se pudo mover la sesión de día.'));
    }
  }, [days, weekStartDate, fetchWeeklyWorkouts, weekdaysFull, L]);

  const handleDropOnDay = (targetDayIdx, targetDateIso) => {
    if (!draggingWorkout) return;
    const { workout, sourceDayIdx } = draggingWorkout;
    setDragOverDayIdx(null);
    if (sourceDayIdx === targetDayIdx) {
      setDraggingWorkout(null);
      return;
    }
    handleMoveWorkoutToDate(workout, targetDateIso, targetDayIdx);
  };

  const handleCompleteAsPlanned = useCallback(async (workout) => {
    if (!workout?.id) return;
    const prevDaysSnapshot = days;

    setDays((prev) =>
      prev.map((d) => ({
        ...d,
        workouts: (d.workouts || []).map((item) =>
          item.id === workout.id
            ? {
                ...item,
                status: 'COMPLETED',
                actualDistanceKm: item.plannedDistanceKm,
                actualDurationMinutes: item.plannedDurationMinutes,
                actualPace: item.plannedPace,
                actualHeartRateAvg: item.plannedHeartRateBpm,
                actualCadence: item.plannedCadence,
                actualTss: item.plannedTss,
                rpe: item.plannedBorgScale,
                actualElevationGainM: item.plannedElevationGainM,
                actualAvgSpeedKmh: item.plannedAvgSpeedKmh,
                actualPowerWatts: item.plannedPowerWatts
              }
            : item
        )
      }))
    );

    try {
      const res = await fetch(`/api/workouts/${workout.id}/complete-as-planned`, {
        method: 'POST',
        credentials: 'include'
      });
      if (!res.ok) {
        throw new Error(L(`Erro ao concluir treino (${res.status})`, `Error completing workout (${res.status})`, `Error al completar la sesión (${res.status})`));
      }
      setMoveToast(L(`"${workout.title}" concluído (realizado = planejado)!`, `"${workout.title}" completed (actual = planned)!`, `"${workout.title}" completado (realizado = planificado)!`));
      setTimeout(() => setMoveToast(''), 3000);
      fetchWeeklyWorkouts();
      setEventRefreshKey(prev => prev + 1);
    } catch (err) {
      setDays(prevDaysSnapshot);
      setError(err.message || L('Não foi possível concluir o treino como planejado.', 'Could not complete workout as planned.', 'No se pudo completar la sesión según lo planificado.'));
    }
  }, [days, fetchWeeklyWorkouts, L]);

  const handleMarkMissed = useCallback(async (workout) => {
    if (!workout?.id) return;
    const prevDaysSnapshot = days;

    setDays((prev) =>
      prev.map((d) => ({
        ...d,
        workouts: (d.workouts || []).map((item) =>
          item.id === workout.id
            ? {
                ...item,
                status: 'MISSED',
                actualDistanceKm: null,
                actualDurationMinutes: null,
                actualPace: null,
                actualHeartRateAvg: null,
                actualTss: null,
                feedbackRating: null
              }
            : item
        )
      }))
    );

    try {
      const res = await fetch(`/api/workouts/${workout.id}/mark-missed`, {
        method: 'POST',
        credentials: 'include'
      });
      if (!res.ok) {
        throw new Error(L(`Erro ao marcar como não realizado (${res.status})`, `Error marking as missed (${res.status})`, `Error al marcar como no realizado (${res.status})`));
      }
      setMoveToast(L(`"${workout.title}" marcado como não realizado.`, `"${workout.title}" marked as missed.`, `"${workout.title}" marcado como no realizado.`));
      setTimeout(() => setMoveToast(''), 3000);
      fetchWeeklyWorkouts();
      setEventRefreshKey(prev => prev + 1);
    } catch (err) {
      setDays(prevDaysSnapshot);
      setError(err.message || L('Não foi possível marcar o treino como não realizado.', 'Could not mark workout as missed.', 'No se pudo marcar la sesión como no realizada.'));
    }
  }, [days, fetchWeeklyWorkouts, L]);

  const handleFeedbackRating = useCallback(async (workout, rating) => {
    if (!workout?.id) return;
    setOpenFeedbackWorkoutId(null);
    const prevDaysSnapshot = days;

    setDays((prev) =>
      prev.map((d) => ({
        ...d,
        workouts: (d.workouts || []).map((item) =>
          item.id === workout.id ? { ...item, feedbackRating: rating } : item
        )
      }))
    );

    try {
      const res = await fetch(`/api/workouts/${workout.id}/feedback`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ feedbackRating: rating })
      });
      if (!res.ok) {
        throw new Error(L(`Erro ao salvar feedback (${res.status})`, `Error saving feedback (${res.status})`, `Error al guardar valoración (${res.status})`));
      }
      const face = FEEDBACK_FACES.find((f) => f.value === rating);
      const faceLabel = face ? L(face.label, face.labelEn, face.labelEs) : rating;
      setMoveToast(L(`Feedback "${faceLabel}" registrado!`, `Feedback "${faceLabel}" saved!`, `¡Valoración "${faceLabel}" guardada!`));
      setTimeout(() => setMoveToast(''), 2500);
    } catch (err) {
      setDays(prevDaysSnapshot);
      setError(err.message || L('Não foi possível salvar seu feedback.', 'Could not save your feedback.', 'No se pudo guardar tu valoración.'));
    }
  }, [days, L]);

  const isCurrentWeek = formatIsoDate(weekStartDate) === formatIsoDate(getMondayOfWeek(new Date()));
  const isoWeekNumber = getIsoWeekNumber(weekStartDate);
  const weekRangeLabel = formatWeekRangeLabel(weekStartDate, monthsShort);

  const weekSummary = useMemo(() => {
    const allWorkouts = days.flatMap(d => d.workouts || []);

    let totalPlannedMin = 0;
    let totalActualMin = 0;
    let totalPlannedKm = 0;
    let totalActualKm = 0;
    let totalPlannedTss = 0;
    let totalActualTss = 0;
    let completedCount = 0;
    let partialCount = 0;
    let weightedDone = 0;
    let weightedTotal = 0;

    const groupsConfig = [
      { id: 'SWIMMING', label: t('weekly.groups.SWIMMING'), icon: 'pool', color: '#0EA5E9', unit: 'm' },
      { id: 'CYCLING', label: t('weekly.groups.CYCLING'), icon: 'directions_bike', color: '#10B981', unit: 'km' },
      { id: 'RUN_WALK', label: t('weekly.groups.RUN_WALK'), icon: 'directions_run', color: '#F43F5E', unit: 'km' },
      { id: 'GYM_STRENGTH', label: t('weekly.groups.GYM_STRENGTH'), icon: 'fitness_center', color: '#F59E0B', unit: 'sess' },
      { id: 'MULTISPORT', label: t('weekly.groups.MULTISPORT'), icon: 'sync_alt', color: '#F97316', unit: 'km' }
    ];

    const groupStatsMap = {};
    for (const g of groupsConfig) {
      groupStatsMap[g.id] = {
        ...g,
        count: 0,
        completedCount: 0,
        plannedKm: 0,
        actualKm: 0,
        plannedMin: 0,
        actualMin: 0,
        weightedDone: 0,
        weightedTotal: 0
      };
    }

    for (const w of allWorkouts) {
      const schema = getModalitySchema(w.modality);
      const groupId = schema.id;

      const planMin = Number(w.plannedDurationMinutes || 0);
      const actMin = w.actualDurationMinutes != null
        ? Number(w.actualDurationMinutes)
        : (w.status === 'COMPLETED' ? planMin : 0);

      const planKm = Number(w.plannedDistanceKm || 0);
      const actKm = w.actualDistanceKm != null
        ? Number(w.actualDistanceKm)
        : (w.status === 'COMPLETED' ? planKm : 0);

      const planTss = Number(w.plannedTss || 0);
      const actTss = w.actualTss != null
        ? Number(w.actualTss)
        : (w.status === 'COMPLETED' ? planTss : 0);

      totalPlannedMin += planMin;
      totalActualMin += actMin;
      totalPlannedKm += planKm;
      totalActualKm += actKm;
      totalPlannedTss += planTss;
      totalActualTss += actTss;

      if (w.status === 'COMPLETED') completedCount += 1;
      if (w.status === 'PARTIAL') partialCount += 1;

      const ratio = getWorkoutCompletionRatio(w);
      const weight = planMin > 0 ? planMin : 60;
      weightedDone += ratio * weight;
      weightedTotal += weight;

      const gs = groupStatsMap[groupId];
      if (gs) {
        gs.count += 1;
        if (w.status === 'COMPLETED') gs.completedCount += 1;
        gs.plannedKm += planKm;
        gs.actualKm += actKm;
        gs.plannedMin += planMin;
        gs.actualMin += actMin;
        gs.weightedDone += ratio * weight;
        gs.weightedTotal += weight;
      }
    }

    const compliancePct = weightedTotal > 0 ? Math.round((weightedDone / weightedTotal) * 100) : 0;
    const totalTimePct = totalPlannedMin > 0
      ? Math.round((totalActualMin / totalPlannedMin) * 100)
      : (totalActualMin > 0 ? 100 : 0);
    const totalDistPct = totalPlannedKm > 0
      ? Math.round((totalActualKm / totalPlannedKm) * 100)
      : (totalActualKm > 0 ? 100 : 0);

    const groups = groupsConfig
      .map(g => {
        const st = groupStatsMap[g.id];
        const pct = st.weightedTotal > 0 ? Math.round((st.weightedDone / st.weightedTotal) * 100) : 0;
        const hasDistance = st.plannedKm > 0 || st.actualKm > 0;
        const hasTime = st.plannedMin > 0 || st.actualMin > 0;

        const distPct = st.plannedKm > 0
          ? Math.round((st.actualKm / st.plannedKm) * 100)
          : (st.actualKm > 0 ? 100 : 0);
        const timePct = st.plannedMin > 0
          ? Math.round((st.actualMin / st.plannedMin) * 100)
          : (st.actualMin > 0 ? 100 : 0);

        let distLabel = '';
        let actualDistText = '';
        let plannedDistText = '';
        if (hasDistance) {
          if (g.unit === 'm') {
            const actM = Math.round(st.actualKm * 1000);
            const planM = Math.round(st.plannedKm * 1000);
            actualDistText = `${actM}m`;
            plannedDistText = planM > 0 ? `${planM}m` : '';
            distLabel = planM > 0 ? `${actM}m / ${planM}m` : `${actM}m`;
          } else {
            const hasPlanDist = st.plannedKm > 0;
            actualDistText = hasPlanDist ? formatKm(st.actualKm) : `${formatKm(st.actualKm)} km`;
            plannedDistText = hasPlanDist ? `${formatKm(st.plannedKm)} km` : '';
            distLabel = hasPlanDist
              ? `${formatKm(st.actualKm)} / ${formatKm(st.plannedKm)} km`
              : `${formatKm(st.actualKm)} km`;
          }
        }

        const actualTimeText = hasTime ? formatMinutesToHours(st.actualMin) : '';
        const plannedTimeText = hasTime && st.plannedMin > 0 ? formatMinutesToHours(st.plannedMin) : '';
        const timeLabel = hasTime
          ? (st.plannedMin > 0
              ? `${formatMinutesToHours(st.actualMin)} / ${formatMinutesToHours(st.plannedMin)}`
              : `${formatMinutesToHours(st.actualMin)}`)
          : '';

        const sessPct = st.count > 0 ? Math.round((st.completedCount / st.count) * 100) : 0;

        return {
          ...st,
          pct,
          hasDistance,
          hasTime,
          distPct,
          timePct,
          distLabel,
          timeLabel,
          actualDistText,
          plannedDistText,
          actualTimeText,
          plannedTimeText,
          sessPct
        };
      })
      .filter(g => g.id !== 'MULTISPORT' || g.count > 0);

    const totalTssPct = totalPlannedTss > 0 ? Math.round((totalActualTss / totalPlannedTss) * 100) : 0;

    return {
      totalWorkouts: allWorkouts.length,
      completedCount,
      partialCount,
      totalPlannedMin,
      totalActualMin,
      totalPlannedKm,
      totalActualKm,
      totalTimePct,
      totalDistPct,
      totalPlannedTss,
      totalActualTss,
      totalTssPct,
      compliancePct,
      groups
    };
  }, [days, t]);

  // 💡 Contagem por status (após filtro de modalidade) para o rodapé interativo
  const statusCounts = useMemo(() => {
    const counts = { COMPLETED: 0, PARTIAL: 0, OVER_ALERT: 0, MISSED: 0, PLANNED: 0 };
    const todayIso = formatIsoDate(new Date());
    days.forEach((day, dayIdx) => {
      const exactDayDate = formatIsoDate(addDays(weekStartDate, dayIdx));
      (day.workouts || []).forEach((w) => {
        if (filterModality !== 'TODOS' && !matchesModalityFilter(w.modality, filterModality)) return;
        const st = getCompactWorkoutCardData(w, exactDayDate, todayIso).cardState;
        if (counts[st] != null) counts[st] += 1;
      });
    });
    return counts;
  }, [days, weekStartDate, filterModality]);

  // 💡 Filtragem local de treinos por modalidade + status clicável
  const getFilteredDays = () => {
    if (filterModality === 'TODOS' && filterStatus === 'TODOS') return days;

    const todayIso = formatIsoDate(new Date());
    return days.map((day, dayIdx) => {
      const exactDayDate = formatIsoDate(addDays(weekStartDate, dayIdx));
      return {
        ...day,
        workouts: (day.workouts || []).filter((w) => {
          if (filterModality !== 'TODOS' && !matchesModalityFilter(w.modality, filterModality)) {
            return false;
          }
          if (filterStatus !== 'TODOS') {
            return getCompactWorkoutCardData(w, exactDayDate, todayIso).cardState === filterStatus;
          }
          return true;
        })
      };
    });
  };

  const activeDays = getFilteredDays();

  const weeklyActionFocus = useMemo(() => {
    const todayIso = formatIsoDate(new Date());
    let hasTodayInWeek = false;
    const todayPending = [];
    const todayDone = [];
    let missedInWeek = 0;
    let missedEventCount = 0;
    let overAlertInWeek = 0;
    let preventionInWeek = 0;
    let standaloneCountInWeek = 0;
    let eventGoalIdWithIssues = null;

    days.forEach((d, idx) => {
      const exactDayDate = formatIsoDate(addDays(weekStartDate, idx));
      const isToday = exactDayDate === todayIso;
      if (isToday) hasTodayInWeek = true;

      (d.workouts || []).forEach((w) => {
        const isLinked = w.targetGoalId != null;
        if (!isLinked) standaloneCountInWeek++;

        const card = getCompactWorkoutCardData(w, exactDayDate, todayIso, L);
        if (card.cardState === 'MISSED') {
          missedInWeek++;
          if (isLinked) {
            missedEventCount++;
            if (eventGoalIdWithIssues == null) eventGoalIdWithIssues = w.targetGoalId;
          }
        }
        if (card.cardState === 'OVER_ALERT') {
          overAlertInWeek++;
          if (isLinked && eventGoalIdWithIssues == null) eventGoalIdWithIssues = w.targetGoalId;
        }
        if (w.preventionFlag) {
          preventionInWeek++;
          if (isLinked && eventGoalIdWithIssues == null) eventGoalIdWithIssues = w.targetGoalId;
        }

        if (isToday) {
          if (card.cardState === 'PLANNED') {
            todayPending.push({ workout: w, card });
          } else if (
            card.cardState === 'COMPLETED' ||
            card.cardState === 'PARTIAL' ||
            card.cardState === 'OVER_ALERT'
          ) {
            todayDone.push({ workout: w, card });
          }
        }
      });
    });

    const upcomingEvent = athleteEvents.find((ev) => Number(ev.daysRemaining ?? -1) >= 0) || null;
    const resolveLinkedEvent = (goalId) =>
      goalId != null ? athleteEvents.find((ev) => Number(ev.id) === Number(goalId)) || null : null;

    if (todayPending.length > 0) {
      const primary = todayPending[0];
      const linkedEvent = resolveLinkedEvent(primary.workout.targetGoalId);
      const replanEvent = resolveLinkedEvent(eventGoalIdWithIssues);
      return {
        kind: 'TODAY_PENDING',
        primary,
        extraTodayCount: todayPending.length - 1,
        missedInWeek,
        missedEventCount,
        overAlertInWeek,
        standaloneCountInWeek,
        linkedEvent,
        upcomingEvent,
        replanEvent
      };
    }

    if (missedInWeek >= 2 || overAlertInWeek >= 1 || preventionInWeek >= 1) {
      return {
        kind: 'WEEK_ALERT',
        missedInWeek,
        missedEventCount,
        overAlertInWeek,
        preventionInWeek,
        replanEvent: resolveLinkedEvent(eventGoalIdWithIssues),
        upcomingEvent,
        todayDoneCount: todayDone.length
      };
    }

    if (hasTodayInWeek && todayDone.length > 0) {
      const primaryDone = todayDone[0];
      return {
        kind: 'TODAY_DONE',
        todayDone,
        linkedEvent: resolveLinkedEvent(primaryDone.workout.targetGoalId),
        upcomingEvent
      };
    }

    if (hasTodayInWeek) {
      return {
        kind: 'REST_DAY',
        todayIso,
        upcomingEvent,
        standaloneCountInWeek
      };
    }

    return null;
  }, [days, weekStartDate, athleteEvents, L]);

  if (loading) {
    return <div className="p-8 text-center text-slate-500 font-['IBM_Plex_Mono']">{t('weekly.loading')}</div>;
  }

  return (
    <div className="max-w-[1720px] mx-auto px-3 sm:px-6 py-3 sm:py-5 space-y-2.5 sm:space-y-4">

      {/* 1. Event Loading Bar */}
      <CalendarControlBar
        athleteId={athleteId}
        refreshTrigger={refreshTrigger + eventRefreshKey}
        onOpenEventPlanner={onOpenEventPlanner}
        onOpenEventReplan={onOpenEventReplan}
        onEventsLoaded={setAthleteEvents}
      />

      {/* Toast / Notificação instantânea flutuante no centro da tela (acima do conteúdo) */}
      {(moveToast || error) && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[100] pointer-events-none flex items-center justify-center px-4"
        >
          <div
            className={`pointer-events-auto animate-fade-in max-w-md w-auto px-5 py-3.5 rounded-2xl text-xs sm:text-sm font-['IBM_Plex_Mono'] font-bold flex items-center gap-3 border-2 shadow-2xl backdrop-blur-md ${
              error
                ? 'bg-rose-50/95 border-rose-400 text-rose-950 shadow-rose-900/20'
                : 'bg-emerald-50/95 border-emerald-400 text-emerald-950 shadow-emerald-900/20'
            }`}
          >
            {error ? (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            )}
            <span className="leading-snug">{error || moveToast}</span>
            <button
              type="button"
              onClick={() => { setError(''); setMoveToast(''); }}
              aria-label={L('Fechar notificação', 'Close notification', 'Cerrar notificación')}
              className="ml-1 p-1 rounded-lg text-current opacity-65 hover:opacity-100 hover:bg-black/5 transition cursor-pointer shrink-0"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* 3. 7-Day Columns Grid & Right Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

        {/* 7 Columns Grid + Docked Period Header + Integrated Legend/Status Filter Footer */}
        <div className="lg:col-span-9 flex flex-col sm:rounded-xl sm:border sm:border-slate-200 sm:dark:border-slate-800 overflow-visible sm:overflow-hidden bg-transparent sm:bg-white sm:dark:bg-[#111827] shadow-none sm:shadow-xs">
          <CalendarPeriodBar
            mode="weekly"
            standaloneMobile
            onSelectMonthly={onViewMonthly}
            dateLabel={`${t('weekly.weekPrefix')} ${isoWeekNumber} • ${weekRangeLabel}`}
            onPrev={handlePrevWeek}
            onNext={handleNextWeek}
            prevTitle={t('weekly.prevWeek')}
            nextTitle={t('weekly.nextWeek')}
            isCurrentPeriod={isCurrentWeek}
            onToday={handleGoToCurrentWeek}
            filterModality={filterModality}
            onChangeFilterModality={setFilterModality}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-7 gap-3 sm:gap-0 divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 flex-1">
          {activeDays.map((day, dayIdx) => {
            const dayDateObj = addDays(weekStartDate, dayIdx);
            const exactDayDate = formatIsoDate(dayDateObj);
            const localizedDayName = weekdaysFull[dayIdx] || day.dayName;
            const localizedMonthShort = monthsShort[dayDateObj.getMonth()] || day.month;
            const isDropTarget = dragOverDayIdx === dayIdx && draggingWorkout && draggingWorkout.sourceDayIdx !== dayIdx;
  return (
            <div
              key={day.id}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (dragOverDayIdx !== dayIdx) setDragOverDayIdx(dayIdx);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) {
                  setDragOverDayIdx(null);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                handleDropOnDay(dayIdx, exactDayDate);
              }}
              className={`flex flex-col transition-all ${
                isDropTarget
                  ? 'bg-orange-100/70 dark:bg-orange-500/20 rounded-2xl sm:rounded-none ring-2 ring-inset ring-[#F97316]'
                  : day.isToday
                    ? 'sm:bg-orange-50/30 sm:dark:bg-orange-500/10 sm:ring-2 sm:ring-inset sm:ring-[#F97316]'
                    : 'sm:bg-slate-50/40 sm:dark:bg-[#0B1120]/45'
              }`}
            >
              {/* Day Header Cell */}
              <div className={`py-2 flex items-center justify-between ${day.isToday ? 'px-3 sm:px-2 rounded-xl sm:rounded-none bg-[#111827] dark:bg-slate-950 text-white sm:border-b sm:border-slate-800 shadow-xs sm:shadow-none' : 'px-1.5 sm:px-2 bg-transparent sm:bg-white sm:dark:bg-[#111827] border-b border-slate-200/80 dark:border-slate-800'
                }`}>
                <div>
                  <div className={`text-[10px] font-sans font-bold uppercase tracking-wider ${day.isToday ? 'text-[#F97316]' : 'text-slate-500 dark:text-slate-400'
                    }`}>
                    {localizedDayName}
                  </div>
                  <div className={`text-base font-bold font-sans tabular-nums leading-tight ${day.isToday ? 'text-white' : 'text-[#111827] dark:text-slate-100'
                    }`}>
                    {day.dateNum} <span className="text-xs font-medium text-slate-400 dark:text-slate-500">{localizedMonthShort}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => onOpenNewWorkout?.(exactDayDate)}
                    title={t('weekly.addWorkoutOn', { day: localizedDayName })}
                    className={`p-1.5 sm:p-1 rounded-lg transition cursor-pointer ${
                      day.isToday 
                        ? 'hover:bg-slate-800 text-slate-400 hover:text-white' 
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-800 dark:hover:text-white'
                    }`}
                  >
                    <Plus className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  </button>
                  {day.isToday && <span className="w-2.5 h-2.5 rounded-full bg-[#F97316] animate-pulse"></span>}
                  {day.badge && !day.isToday && (
                    <span className="text-[10px] font-sans font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-1.5 py-0.5 rounded">
                      {day.badge === 'HOJE' ? t('weekly.todayBadge') : day.badge}
                    </span>
                  )}
                </div>
              </div>

              {/* Workouts Stack */}
              <div className={`px-0 pt-2 pb-0.5 sm:p-1.5 space-y-2.5 sm:space-y-2 flex-1 ${day.workouts && day.workouts.length > 0 ? 'min-h-[84px]' : 'min-h-[48px]'} sm:min-h-[200px] xl:min-h-[350px] flex flex-col`}>
                {day.workouts && day.workouts.length > 0 ? (
                  day.workouts.map((w) => {
                    const todayIso = formatIsoDate(new Date());
                    const card = getCompactWorkoutCardData(w, exactDayDate, todayIso, L);
                    const brokenPrs = parseJsonSafe(w.brokenRecordsJson, []);

                    const cardTheme = CARD_STATE_THEMES[card.cardState] || CARD_STATE_THEMES.PLANNED;

                    const actualPrimaryColor =
                      card.cardState === 'COMPLETED'
                        ? 'text-[#15803D] dark:text-emerald-400 font-semibold md:font-bold'
                        : card.cardState === 'PARTIAL'
                          ? 'text-[#B45309] dark:text-amber-400 font-semibold md:font-bold'
                          : card.cardState === 'OVER_ALERT'
                            ? 'text-[#EA580C] dark:text-orange-400 font-semibold md:font-bold'
                            : card.cardState === 'MISSED' && card.hasRealized
                              ? 'text-[#DC2626] dark:text-rose-400 font-semibold md:font-bold'
                              : 'text-slate-400 dark:text-slate-500 font-normal md:font-medium';

                    const isBeingDragged = draggingWorkout?.workout?.id === w.id;

                    const isCompleted = card.cardState === 'COMPLETED';
                    const isPartial = card.cardState === 'PARTIAL';
                    const isOver = card.cardState === 'OVER_ALERT';
                    const isMissed = card.cardState === 'MISSED';

                    const statusTitle = isCompleted
                      ? L('Realizado (clique para alterar)', 'Completed (click to change)', 'Realizado (haz clic para cambiar)')
                      : isMissed
                        ? L('Não realizado (clique para alterar)', 'Missed (click to change)', 'No realizado (haz clic para cambiar)')
                        : L('A Fazer / Parcial (clique para marcar Realizado ou Não realizado)', 'To Do / Partial (click to mark Completed or Missed)', 'Por hacer / Parcial (haz clic para marcar Realizado o No realizado)');

                    const statusGlyph = isCompleted
                      ? 'done_all'
                      : isPartial
                        ? 'check'
                        : isOver
                          ? 'bolt'
                          : isMissed
                            ? 'event_busy'
                            : 'schedule';

                    const statusControl = (
                      <div className="relative flex items-center" data-card-popover onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenFeedbackWorkoutId(null);
                            setOpenStatusWorkoutId((prev) => (prev === w.id ? null : w.id));
                          }}
                          title={statusTitle}
                          aria-label={statusTitle}
                          className={`p-1.5 md:p-1 rounded-lg hover:scale-105 active:scale-95 transition cursor-pointer flex items-center justify-center ${cardTheme.cornerBtn}`}
                        >
                          <GoogleIcon name={statusGlyph} className="w-4 h-4 md:w-3.5 md:h-3.5" />
                        </button>

                        {openStatusWorkoutId === w.id && (
                          <div
                            className="absolute left-0 top-full mt-2 z-50 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl p-2 flex items-center gap-1.5 animate-fade-in"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenStatusWorkoutId(null);
                                handleCompleteAsPlanned(w);
                              }}
                              title={L('Realizei como planejado', 'Completed as planned', 'Realizado según lo planificado')}
                              aria-label={L('Realizei como planejado', 'Completed as planned', 'Realizado según lo planificado')}
                              className={`p-1.5 rounded-xl flex items-center justify-center transition cursor-pointer hover:scale-110 ${
                                card.cardState === 'COMPLETED'
                                  ? 'text-[#15803D] dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-500/25 ring-2 ring-emerald-400 scale-105'
                                  : 'text-[#15803D] dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 dark:hover:bg-emerald-500/25'
                              }`}
                            >
                              <GoogleIcon name="check_circle" filled className="w-8 h-8" />
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenStatusWorkoutId(null);
                                handleMarkMissed(w);
                              }}
                              title={L('Não realizado', 'Missed', 'No realizado')}
                              aria-label={L('Não realizado', 'Missed', 'No realizado')}
                              className={`p-1.5 rounded-xl flex items-center justify-center transition cursor-pointer hover:scale-110 ${
                                card.cardState === 'MISSED'
                                  ? 'text-[#DC2626] dark:text-rose-300 bg-rose-100 dark:bg-rose-500/25 ring-2 ring-rose-400 scale-105'
                                  : 'text-[#DC2626] dark:text-rose-400 bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25'
                              }`}
                            >
                              <GoogleIcon name="cancel" filled className="w-8 h-8" />
                            </button>
                          </div>
                        )}
                      </div>
                    );

                    const ratedFace = FEEDBACK_FACES.find((f) => f.value === w.feedbackRating);
                    const ratedFaceLabel = ratedFace ? L(ratedFace.label, ratedFace.labelEn, ratedFace.labelEs) : '';
                    const canRate =
                      card.cardState === 'COMPLETED' ||
                      card.cardState === 'PARTIAL' ||
                      card.cardState === 'OVER_ALERT';
                    const currentFaceIcon = ratedFace
                      ? ratedFace.icon
                      : card.cardState === 'OVER_ALERT'
                        ? 'local_fire_department'
                        : card.cardState === 'PARTIAL'
                          ? 'sentiment_neutral'
                          : 'add_reaction';
                    const currentLabel = ratedFace
                      ? L(
                          `Feedback: ${ratedFaceLabel} (${ratedFace.value}/5 — clique para alterar)`,
                          `Feedback: ${ratedFaceLabel} (${ratedFace.value}/5 — click to change)`,
                          `Valoración: ${ratedFaceLabel} (${ratedFace.value}/5 — haz clic para cambiar)`
                        )
                      : L('Clique para avaliar o treino (1 a 5)', 'Click to rate workout (1 to 5)', 'Haz clic para valorar la sesión (1 a 5)');

                    const feedbackControl = canRate ? (
                      <div className="relative flex items-center" data-card-popover onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenStatusWorkoutId(null);
                            setOpenFeedbackWorkoutId((prev) => (prev === w.id ? null : w.id));
                          }}
                          title={currentLabel}
                          aria-label={currentLabel}
                          className={`p-1.5 md:p-1 rounded-lg hover:scale-105 active:scale-95 transition cursor-pointer flex items-center justify-center ${
                            ratedFace
                              ? ratedFace.cornerClass
                              : cardTheme.unratedFeedbackBtn
                          }`}
                        >
                          <GoogleIcon name={currentFaceIcon} className="w-4 h-4 md:w-3.5 md:h-3.5" />
                        </button>

                        {openFeedbackWorkoutId === w.id && (
                          <div
                            className={`absolute top-full mt-2 z-50 w-[238px] bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-700 rounded-2xl shadow-xl p-2 animate-fade-in ${
                              dayIdx === 0 ? 'right-0 sm:-right-16' : 'right-0'
                            }`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center justify-between gap-2 px-1 pb-1.5 mb-1.5 border-b border-slate-100 dark:border-slate-800">
                              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 tracking-tight">
                                {L('Como foi o treino?', 'How did it feel?', '¿Cómo te sentiste?')}
                              </span>
                              {ratedFace && (
                                <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-md tabular-nums">
                                  {ratedFace.value}/5
                                </span>
                              )}
                            </div>

                            <div className="grid grid-cols-5 gap-1">
                              {FEEDBACK_FACES.map((face) => {
                                const isSelected = w.feedbackRating === face.value;
                                const faceLbl = L(face.label, face.labelEn, face.labelEs);
                                const shortLbl = L(face.shortLabel, face.shortLabelEn, face.shortLabelEs);
  return (
                                  <button
                                    key={face.value}
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleFeedbackRating(w, face.value);
                                    }}
                                    title={faceLbl}
                                    aria-label={L(`Feedback: ${faceLbl}`, `Feedback: ${faceLbl}`, `Valoración: ${faceLbl}`)}
                                    className={`py-1.5 px-0.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition cursor-pointer hover:scale-[1.04] active:scale-95 ${
                                      isSelected
                                        ? `${face.colorClass} shadow-2xs`
                                        : face.idleClass
                                    }`}
                                  >
                                    <GoogleIcon name={face.icon} filled={isSelected} className="w-6 h-6 text-[23px]!" />
                                    <span className={`text-[9px] leading-none tracking-tight ${isSelected ? 'font-semibold' : 'font-medium opacity-85'}`}>
                                      {shortLbl}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : null;

  return (
                      <div
                        key={w.id}
                        draggable={true}
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', String(w.id));
                          e.dataTransfer.effectAllowed = 'move';
                          setDraggingWorkout({ workout: w, sourceDayIdx: dayIdx });
                        }}
                        onDragEnd={() => {
                          setDraggingWorkout(null);
                          setDragOverDayIdx(null);
                        }}
                        onClick={() => onSelectWorkout(w)}
                        title={`${w.title} ${L('(arraste para outro dia ou use os ícones do topo)', '(drag to another day or use top icons)', '(arrastra a otro día o usa los iconos superiores)')}`}
                        className={`relative bg-white dark:bg-[#111827] rounded-2xl sm:rounded-xl shadow-sm dark:shadow-black/30 border-0 sm:border cursor-grab active:cursor-grabbing hover:shadow-md transition-all group ${
                          openFeedbackWorkoutId === w.id || openStatusWorkoutId === w.id ? 'z-30' : ''
                        } ${
                          isBeingDragged
                            ? 'opacity-45 scale-[0.97] ring-2 ring-[#F97316]'
                            : card.cardState === 'OVER_ALERT'
                              ? 'ring-1 ring-[#EA580C]/50 sm:ring-0 sm:border-[#EA580C]/70 sm:hover:border-[#EA580C]'
                              : 'sm:border-slate-200 sm:dark:border-slate-800 sm:hover:border-slate-300 sm:dark:hover:border-slate-700'
                        }`}
                      >
                        {/* 1. Banner Superior por Status + Medalhão Central da Modalidade + Explicação & Feedback */}
                        <div className={`${cardTheme.headerBg} rounded-t-2xl sm:rounded-t-[11px] px-3 md:px-2 pt-2.5 md:pt-2 pb-2 md:pb-1.5 grid grid-cols-[1fr_auto_1fr] items-center gap-1`}>
                          <div className="flex items-center justify-start self-start">
                            {statusControl}
                          </div>

                          <div className="flex items-center justify-center">
                            <div className="flex items-center justify-center py-0.5 transition-transform duration-200 group-hover:scale-105">
                              <GoogleIcon
                                name={card.schema.modality.icon}
                                className={`w-10 h-10 md:w-8 md:h-8 text-[38px]! md:text-[32px]! flex items-center justify-center ${cardTheme.medallionIcon}`}
                                style={{ lineHeight: 1 }}
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-end gap-1 self-start" onClick={(e) => e.stopPropagation()}>
                            <WorkoutGuideButton
                              variant="cornerIcon"
                              buttonClassName={cardTheme.cornerBtn}
                              workoutId={w.id}
                              workoutDate={w.date}
                              workoutStatus={card.cardState}
                              targetGoalId={w.targetGoalId}
                              events={athleteEvents}
                              athleteId={athleteId}
                              title={w.title}
                              schema={card.schema}
                              sessionType={w.sessionType}
                              plannedValues={{
                                distanceKm: w.plannedDistanceKm != null ? String(w.plannedDistanceKm) : '',
                                durationMinutes: w.plannedDurationMinutes != null ? String(w.plannedDurationMinutes) : '',
                                pace: w.plannedPace || '',
                                heartRateZone: w.plannedHeartRateZone || '',
                                heartRateBpm: w.plannedHeartRateBpm != null ? String(w.plannedHeartRateBpm) : '',
                                cadence: w.plannedCadence != null ? String(w.plannedCadence) : '',
                                powerWatts: w.plannedPowerWatts != null ? String(w.plannedPowerWatts) : '',
                                ftpPercent: w.plannedFtpPercent != null ? String(w.plannedFtpPercent) : '',
                                borgScale: w.plannedBorgScale != null ? String(w.plannedBorgScale) : ''
                              }}
                              actualValues={{
                                distanceKm: w.actualDistanceKm,
                                durationMinutes: w.actualDurationMinutes,
                                pace: w.actualPace,
                                heartRateBpm: w.actualHeartRateAvg,
                                powerWatts: w.actualPowerWatts,
                                tss: w.actualTss
                              }}
                              stage1Title={w.stage1Title}
                              stage1Desc={w.stage1Desc}
                              stage2Title={w.stage2Title}
                              stage2Desc={w.stage2Desc}
                              stage3Title={w.stage3Title}
                              stage3Desc={w.stage3Desc}
                              strengthBlocks={parseJsonSafe(w.strengthBlocksJson, [])}
                              systemDiagnosis={w.systemDiagnosis}
                            />
                            {feedbackControl}
                          </div>
                        </div>

                        {/* Título centralizado (até 2 linhas no mobile, 1 linha no desktop) */}
                        <div className="px-3.5 md:px-2 pt-2.5 md:pt-1.5 pb-2 md:pb-1 border-b border-slate-100 dark:border-slate-800 text-[16px] md:text-[11px] leading-snug font-semibold md:font-bold font-sans tracking-tight text-[#111827] dark:text-white line-clamp-2 md:line-clamp-1 text-center">
                          {w.title}
                        </div>

                        {/* Selo Visual: Novo Recorde Pessoal (RP) */}
                        {brokenPrs.length > 0 && (
                          <div
                            title={brokenPrs.map(p => `${p.title}: ${p.displayValue}`).join(' • ')}
                            className="bg-gradient-to-r from-amber-300 via-amber-400 to-[#F97316] text-[#111827] px-2 py-1 md:py-0.5 text-xs md:text-[9px] font-sans tabular-nums font-semibold md:font-bold tracking-wide flex items-center justify-center gap-1 border-b border-amber-500/40"
                          >
                            <Trophy className="w-3.5 h-3.5 md:w-3 md:h-3 text-[#111827]" />
                            <span className="truncate">
                              {brokenPrs.length === 1
                                ? `${L('NOVO RP', 'NEW PR', 'NUEVO RP')} • ${brokenPrs[0].displayValue}`
                                : L(`${brokenPrs.length} NOVOS RPs`, `${brokenPrs.length} NEW PRs`, `${brokenPrs.length} NUEVOS RPs`)}
                            </span>
                          </div>
                        )}

                        {/* 2. Grade Comparativa Clássica (tamanho App legível com pesos suaves: semibold/medium) */}
                        <div className="px-4 md:px-2 pt-2 pb-3 md:pt-1.5 md:pb-1.5 space-y-2 md:space-y-1.5 font-sans tabular-nums tracking-tight">
                          {/* Micro-cabeçalho Planejado | Realizado */}
                          <div className="grid grid-cols-[1fr_36px_1fr] md:grid-cols-[1fr_20px_1fr] items-center gap-1 pb-0.5 border-b border-slate-100/80 dark:border-slate-800">
                            <span className="text-center text-[10px] md:text-[8.5px] font-normal uppercase tracking-wider text-slate-400 dark:text-slate-500">
                              {L('Planejado', 'Planned', 'Planeado')}
                            </span>
                            <span />
                            <span className="text-center text-[10px] md:text-[8.5px] font-normal uppercase tracking-wider text-slate-400 dark:text-slate-500">
                              {L('Realizado', 'Actual', 'Realizado')}
                            </span>
                          </div>
                          {/* Linha 1: Distância / Volume */}
                          <div className="grid grid-cols-[1fr_36px_1fr] md:grid-cols-[1fr_20px_1fr] items-center gap-1">
                            <span className="text-center text-lg md:text-[11px] text-slate-700 dark:text-slate-300 font-normal leading-tight truncate">{card.planDist}</span>
                            <span className="flex items-center justify-center text-[#8B4513] dark:text-amber-500">
                              <GoogleIcon name="add_road" filled className="w-6 h-6 md:w-3.5 md:h-3.5 text-[22px]! md:text-[14px]!" />
                            </span>
                            <span className={`text-center text-lg md:text-[11px] leading-tight truncate ${actualPrimaryColor}`}>{card.actDist}</span>
                          </div>

                          {/* Linha 2: Duração */}
                          <div className="grid grid-cols-[1fr_36px_1fr] md:grid-cols-[1fr_20px_1fr] items-center gap-1">
                            <span className="text-center text-lg md:text-[11px] text-slate-700 dark:text-slate-300 font-normal leading-tight truncate">{card.planDur}</span>
                            <span className="flex items-center justify-center text-blue-600 dark:text-sky-400">
                              <GoogleIcon name="timer" className="w-6 h-6 md:w-3.5 md:h-3.5 text-[22px]! md:text-[14px]!" />
                            </span>
                            <span className={`text-center text-lg md:text-[11px] leading-tight truncate ${actualPrimaryColor}`}>{card.actDur}</span>
                          </div>

                          {/* Linha 3: Pace / Velocidade / RPE */}
                          <div className="grid grid-cols-[1fr_36px_1fr] md:grid-cols-[1fr_20px_1fr] items-center gap-1">
                            <span className="text-center text-[17px] md:text-[11px] text-slate-700 dark:text-slate-300 font-normal leading-tight truncate">{card.planPace}</span>
                            <span className="flex items-center justify-center text-yellow-500">
                              <GoogleIcon name="bolt" filled className="w-6 h-6 md:w-3.5 md:h-3.5 text-[22px]! md:text-[14px]!" />
                            </span>
                            <span className={`text-center text-[17px] md:text-[11px] leading-tight truncate ${actualPrimaryColor}`}>{card.actPace}</span>
                          </div>

                          {/* Linha 4: Zona/Intensidade e Frequência Cardíaca */}
                          <div className="grid grid-cols-[1fr_36px_1fr] md:grid-cols-[1fr_20px_1fr] items-center gap-1">
                            <span className="text-center text-[17px] md:text-[11px] text-slate-700 dark:text-slate-300 font-normal leading-tight truncate">{card.planIntensity}</span>
                            <span className="flex items-center justify-center text-red-500">
                              <GoogleIcon name="favorite" filled className="w-6 h-6 md:w-3.5 md:h-3.5 text-[22px]! md:text-[14px]!" />
                            </span>
                            <span className={`text-center text-[17px] md:text-[11px] leading-tight truncate ${card.hasRealized ? 'text-[#111827] dark:text-slate-100 font-medium md:font-semibold' : 'text-slate-400 dark:text-slate-500 font-normal md:font-medium'}`}>
                              {card.actHr}
                            </span>
                          </div>
                        </div>

                        {/* 3. Footer Criativo: Barra de Adesão + Carga / Telemetria Extra & Sinais */}
                        {(() => {
                          const barColor =
                            card.cardState === 'COMPLETED'
                              ? 'bg-[#16A34A]'
                              : card.cardState === 'PARTIAL'
                                ? 'bg-[#EAB308]'
                                : card.cardState === 'OVER_ALERT'
                                  ? 'bg-gradient-to-r from-[#F97316] to-[#DC2626]'
                                  : card.cardState === 'MISSED'
                                    ? 'bg-[#EF4444]'
                                    : 'bg-slate-300';

                          const deltaColor =
                            card.cardState === 'COMPLETED'
                              ? 'text-[#15803D]'
                              : card.cardState === 'OVER_ALERT'
                                ? 'text-[#EA580C]'
                                : 'text-slate-500';

                          const stagesText =
                            card.stagesCount === 1
                              ? t('weekly.cardFooter.stagesOne')
                              : t('weekly.cardFooter.stagesMany', { count: card.stagesCount });

  return (
                            <div className="bg-slate-50/90 dark:bg-[#0B1120]/65 border-t border-slate-100 dark:border-slate-800 rounded-b-2xl sm:rounded-b-[11px] px-3.5 md:px-2 py-2.5 md:py-1.5 space-y-1.5 md:space-y-1">
                              {/* Barra slim de execução do treino */}
                              <div
                                title={
                                  card.cardState === 'PLANNED'
                                    ? t('weekly.cardFooter.plannedHint')
                                    : t('weekly.cardFooter.adherenceTooltip', { pct: card.completionPct ?? card.adherencePct })
                                }
                                className="w-full h-1.5 md:h-1 bg-slate-200/80 dark:bg-slate-800 rounded-full overflow-hidden"
                              >
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                                  style={{
                                    width: `${card.cardState === 'PLANNED' ? 100 : card.adherencePct}%`,
                                    opacity: card.cardState === 'PLANNED' ? 0.35 : 1
                                  }}
                                />
                              </div>

                              {/* Linha de carga e micro-sinais */}
                              <div className="flex items-center justify-between gap-1.5 font-sans text-xs md:text-[10px] text-slate-600 dark:text-slate-300 tabular-nums leading-none">
                                <div className="flex items-center gap-1 min-w-0 truncate">
                                  {card.tssValue != null && card.tssValue > 0 ? (
                                    <span className="inline-flex items-center gap-0.5 font-bold text-[#111827] dark:text-white shrink-0">
                                      <GoogleIcon name="bolt" filled className="w-3 h-3 text-[#F97316]" />
                                      {card.tssValue} TSS
                                    </span>
                                  ) : card.rpeValue != null && card.rpeValue > 0 ? (
                                    <span className="font-bold text-slate-700 shrink-0">RPE {card.rpeValue}</span>
                                  ) : card.completionPct != null && card.cardState !== 'PLANNED' ? (
                                    <span className="font-bold text-slate-700 shrink-0">{card.completionPct}%</span>
                                  ) : card.stagesCount > 0 ? (
                                    <span className="font-semibold text-slate-500 shrink-0">{stagesText}</span>
                                  ) : (
                                    <span className="font-semibold text-slate-400 shrink-0">{card.schema.modality.shortLabel || w.modality}</span>
                                  )}

                                  {card.deltaLabel && (
                                    <span className={`font-bold truncate ${deltaColor}`}>
                                      ({card.deltaLabel})
                                    </span>
                                  )}
                                  {!card.deltaLabel && card.completionPct != null && (card.cardState === 'PARTIAL' || card.cardState === 'OVER_ALERT') && card.tssValue > 0 && (
                                    <span className={`font-bold ${deltaColor}`}>
                                      • {card.completionPct}%
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-1 shrink-0 text-slate-500">
                                  {card.hasPrevention && (
                                    <span title={t('weekly.cardFooter.preventionTooltip')} className="inline-flex items-center text-rose-600">
                                      <GoogleIcon name="gpp_maybe" filled className="w-3 h-3" />
                                    </span>
                                  )}
                                  {card.hasFeedbackNote && (
                                    <span title={w.athleteFeedbackNotes} className="inline-flex items-center text-cyan-600">
                                      <GoogleIcon name="chat_bubble" filled className="w-3 h-3" />
                                    </span>
                                  )}
                                  {!card.hasFeedbackNote && card.elevValue != null && Number(card.elevValue) > 0 ? (
                                    <span className="inline-flex items-center gap-0.5 font-semibold text-slate-600 dark:text-slate-300">
                                      <GoogleIcon name="landscape" className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                      {Math.round(Number(card.elevValue))}m
                                    </span>
                                  ) : !card.hasFeedbackNote && card.cadenceValue != null && Number(card.cadenceValue) > 0 && card.cadenceUnit ? (
                                    <span className="font-semibold text-slate-500 dark:text-slate-400">
                                      {card.cadenceValue}{card.cadenceUnit}
                                    </span>
                                  ) : !card.hasFeedbackNote && card.stagesCount > 0 && (card.tssValue > 0 || card.rpeValue > 0) ? (
                                    <span className="font-semibold text-slate-500 dark:text-slate-400">{stagesText}</span>
                                  ) : null}
                                  {card.isAi && (
                                    <span
                                      title={t('weekly.cardFooter.aiTooltip')}
                                      className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-orange-100 dark:bg-orange-500/20 text-[#EA580C] dark:text-orange-300 font-extrabold text-[8px]"
                                    >
                                      <GoogleIcon name="auto_awesome" filled className="w-2.5 h-2.5" />
                                      {t('weekly.cardFooter.aiTag')}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })
                ) : (
                  <div
                    onClick={() => onOpenNewWorkout?.(exactDayDate)}
                    className={`flex-1 flex flex-col items-center justify-center p-2.5 sm:p-3 border border-dashed sm:border-2 rounded-2xl sm:rounded-xl text-center transition cursor-pointer group min-h-[76px] sm:min-h-[120px] ${
                      isDropTarget
                        ? 'border-[#F97316] bg-orange-100/80 dark:bg-orange-500/20 text-[#EA580C] dark:text-orange-300'
                        : 'bg-white/70 dark:bg-[#111827]/70 sm:bg-transparent border-slate-200 dark:border-slate-800 hover:border-[#F97316] hover:bg-orange-50/30 dark:hover:bg-orange-500/10'
                    }`}
                  >
                    {isDropTarget ? (
                      <span className="text-[11px] font-['IBM_Plex_Mono'] font-extrabold text-[#EA580C]">
                        {t('weekly.dropHere')}
                      </span>
                    ) : (
                      <>
                        <Plus className="w-5 h-5 text-slate-300 dark:text-slate-600 group-hover:text-[#F97316] mb-1 transition" />
                        <span className="text-[10px] font-['IBM_Plex_Mono'] text-slate-400 dark:text-slate-500 group-hover:text-slate-800 dark:group-hover:text-slate-200 font-semibold">
                          {t('weekly.addWorkout')}
                        </span>
                      </>
                    )}
                  </div>
                )}

                {day.workouts && day.workouts.length > 0 && isDropTarget && (
                  <div className="p-2 border-2 border-dashed border-[#F97316] bg-orange-100/80 dark:bg-orange-500/20 rounded-xl text-center text-[10px] font-['IBM_Plex_Mono'] font-extrabold text-[#EA580C] dark:text-orange-300">
                    {t('weekly.dropHere')}
                  </div>
                )}
              </div>
            </div>
            );
          })}
          </div>

          {/* Rodapé Integrado do Calendário: Legenda + Filtro Clicável por Status */}
          <div className="mt-2 sm:mt-0 rounded-xl sm:rounded-none border border-slate-200 dark:border-slate-800 sm:border-0 sm:border-t bg-white dark:bg-[#111827] sm:bg-slate-50/90 sm:dark:bg-[#111827] shadow-xs sm:shadow-none px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-sans tabular-nums">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider mr-1">{t('weekly.statusLabel')}</span>
              {[
                { id: 'COMPLETED', label: t('weekly.statuses.COMPLETED'), dot: 'bg-[#86EFAC] border border-[#15803D]/50', pill: 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200/80 dark:border-emerald-800 text-[#064E3B] dark:text-emerald-300' },
                { id: 'PARTIAL', label: t('weekly.statuses.PARTIAL'), dot: 'bg-[#FDE047] border border-amber-500/50', pill: 'bg-yellow-50 dark:bg-amber-950/60 border-yellow-200 dark:border-amber-800 text-[#713F12] dark:text-amber-300' },
                { id: 'OVER_ALERT', label: t('weekly.statuses.OVER_ALERT'), dot: 'bg-gradient-to-r from-[#F97316] to-[#DC2626]', pill: 'bg-orange-50 dark:bg-orange-950/60 border-orange-200 dark:border-orange-800 text-[#C2410C] dark:text-orange-300' },
                { id: 'MISSED', label: t('weekly.statuses.MISSED'), dot: 'bg-[#EF4444]', pill: 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-[#B91C1C] dark:text-rose-300' },
                { id: 'PLANNED', label: t('weekly.statuses.PLANNED'), dot: 'bg-slate-300 dark:bg-slate-500 border border-slate-400/50', pill: 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300' }
              ].map((st) => {
                const isSelected = filterStatus === st.id;
                const dimmed = filterStatus !== 'TODOS' && !isSelected;
                const cnt = statusCounts[st.id] || 0;
  return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setFilterStatus((prev) => (prev === st.id ? 'TODOS' : st.id))}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-bold whitespace-nowrap transition cursor-pointer ${st.pill} ${
                      isSelected
                        ? 'ring-2 ring-[#111827]/30 dark:ring-white/40 shadow-xs scale-[1.03]'
                        : dimmed
                          ? 'opacity-45 hover:opacity-85'
                          : 'hover:shadow-2xs'
                    }`}
                  >
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${st.dot}`} />
                    <span>{st.label}</span>
                    {cnt > 0 && <span className="opacity-70 font-semibold">({cnt})</span>}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              {filterStatus !== 'TODOS' ? (
                <button
                  type="button"
                  onClick={() => setFilterStatus('TODOS')}
                  className="text-[10px] font-bold text-[#EA580C] dark:text-orange-400 hover:underline cursor-pointer"
                >
                  {t('weekly.showAll')}
                </button>
              ) : (
                <span className="text-[10px] text-slate-400 dark:text-slate-500 hidden sm:inline">
                  {t('weekly.clickFilterHint')}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right Sidebar: Resumo da Semana */}
        <div className="lg:col-span-3 space-y-4">
          <div className="bg-white dark:bg-[#111827] p-4 sm:p-5 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-4 shadow-sm font-sans">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <span className="text-[11px] font-sans font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                  {t('weekly.summaryTag', { week: isoWeekNumber })}
                </span>
                <h3 className="text-lg font-bold font-sans text-slate-900 dark:text-white leading-tight">
                  {t('weekly.summaryTitle')}
                </h3>
              </div>
              <span className="bg-[#F97316] text-white font-sans tabular-nums text-xs font-semibold px-2.5 py-1 rounded-lg">
                {weekSummary.completedCount}/{weekSummary.totalWorkouts}
              </span>
            </div>

            {/* Grid Compacto 2 Colunas (Tempo & Distância) + Barra Horizontal TSS */}
            {(() => {
              const showWeeklyTime = weekSummary.totalPlannedMin > 0 || weekSummary.totalActualMin > 0;
              const showWeeklyDist = weekSummary.totalPlannedKm > 0 || weekSummary.totalActualKm > 0;
  return (
                <div className="space-y-2.5 font-sans tabular-nums">
                  {(showWeeklyTime || showWeeklyDist) && (
                    <div className="grid grid-cols-2 gap-2.5">
                      {showWeeklyTime && (
                        <div className={`bg-slate-50 dark:bg-[#1E293B] rounded-xl p-3 flex flex-col justify-between min-w-0 ${!showWeeklyDist ? 'col-span-2' : ''}`}>
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1 min-w-0 truncate">
                              <Clock className="w-3.5 h-3.5 text-slate-800 dark:text-slate-200 shrink-0" />
                              <span className="truncate">{t('weekly.weeklyTime')}</span>
                            </span>
                            <span className="text-[11px] font-semibold text-[#F97316] tabular-nums shrink-0">
                              {weekSummary.totalTimePct}%
                            </span>
                          </div>
                          <div className="mt-1.5 min-w-0">
                            <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums leading-tight truncate">
                              {formatMinutesToHours(weekSummary.totalActualMin)}
                            </div>
                            {weekSummary.totalPlannedMin > 0 && (
                              <div className="text-xs font-normal text-slate-400 dark:text-slate-500 tabular-nums mt-0.5 truncate">
                                / {formatMinutesToHours(weekSummary.totalPlannedMin)}
                              </div>
                            )}
                          </div>
                          <div className="mt-2 w-full h-1.5 bg-slate-200/80 dark:bg-slate-700 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full bg-slate-900 dark:bg-sky-400 transition-all duration-300"
                              style={{ width: `${Math.min(100, weekSummary.totalTimePct)}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {showWeeklyDist && (
                        <div className={`bg-slate-50 dark:bg-[#1E293B] rounded-xl p-3 flex flex-col justify-between min-w-0 ${!showWeeklyTime ? 'col-span-2' : ''}`}>
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1 min-w-0 truncate">
                              <Ruler className="w-3.5 h-3.5 text-[#06B6D4] shrink-0" />
                              <span className="truncate">{t('weekly.weeklyDistance')}</span>
                            </span>
                            <span className="text-[11px] font-semibold text-[#06B6D4] tabular-nums shrink-0">
                              {weekSummary.totalDistPct}%
                            </span>
                          </div>
                          <div className="mt-1.5 min-w-0">
                            <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums leading-tight truncate">
                              {formatKm(weekSummary.totalActualKm)} km
                            </div>
                            {weekSummary.totalPlannedKm > 0 && (
                              <div className="text-xs font-normal text-slate-400 dark:text-slate-500 tabular-nums mt-0.5 truncate">
                                / {formatKm(weekSummary.totalPlannedKm)} km
                              </div>
                            )}
                          </div>
                          <div className="mt-2 w-full h-1.5 bg-slate-200/80 dark:bg-slate-700 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#06B6D4] transition-all duration-300"
                              style={{ width: `${Math.min(100, weekSummary.totalDistPct)}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="bg-slate-50 dark:bg-[#1E293B] rounded-lg p-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500 dark:text-slate-400 font-semibold truncate">{t('weekly.tssExecPlan')}</span>
                    <span className="tabular-nums shrink-0">
                      <span className="font-bold text-slate-900 dark:text-white">{weekSummary.totalActualTss}</span>
                      <span className="font-normal text-slate-400 dark:text-slate-500"> / {weekSummary.totalPlannedTss} pts</span>
                      <span className="ml-1.5 font-semibold text-[#F97316]">{weekSummary.totalTssPct}%</span>
                    </span>
                  </div>
                </div>
              );
            })()}

            {/* Dynamic Progress Bars by Modality Group */}
            {weekSummary.groups.some((grp) => grp.count > 0) && (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {weekSummary.groups
                  .filter((grp) => grp.count > 0)
                  .map((grp) => (
                <div
                  key={grp.id}
                  title={`${grp.label} • ${grp.completedCount}/${grp.count} ${t('weekly.sessions')}`}
                  className="flex items-center gap-3 py-2.5 first:pt-0.5 last:pb-0.5"
                >
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: grp.count > 0 ? `${grp.color}1F` : 'rgba(148, 163, 184, 0.1)',
                      color: grp.count > 0 ? grp.color : '#94A3B8'
                    }}
                  >
                    <GoogleIcon
                      name={grp.icon}
                      className="w-5 h-5"
                      style={{ color: grp.count > 0 ? grp.color : '#94A3B8' }}
                    />
                  </div>

                  <div className="flex-1 min-w-0 space-y-2 font-sans tabular-nums">
                    {grp.hasDistance && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs leading-tight">
                          <span className="text-slate-600 dark:text-slate-300 font-medium shrink-0">{t('weekly.distance')}</span>
                          <div className="flex items-baseline justify-end gap-1.5 min-w-0">
                            <span className="truncate">
                              <span className="font-bold text-slate-900 dark:text-white">{grp.actualDistText}</span>
                              {grp.plannedDistText && (
                                <span className="font-normal text-slate-400 dark:text-slate-500"> / {grp.plannedDistText}</span>
                              )}
                            </span>
                            <span className="font-semibold text-[#B45309] dark:text-amber-400 min-w-[32px] text-right shrink-0">
                              {grp.distPct}%
                            </span>
                          </div>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300 bg-[#B45309] dark:bg-amber-500"
                            style={{ width: `${Math.min(100, grp.distPct)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {grp.hasTime && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs leading-tight">
                          <span className="text-slate-600 dark:text-slate-300 font-medium shrink-0">{t('weekly.duration')}</span>
                          <div className="flex items-baseline justify-end gap-1.5 min-w-0">
                            <span className="truncate">
                              <span className="font-bold text-slate-900 dark:text-white">{grp.actualTimeText}</span>
                              {grp.plannedTimeText && (
                                <span className="font-normal text-slate-400 dark:text-slate-500"> / {grp.plannedTimeText}</span>
                              )}
                            </span>
                            <span className="font-semibold text-[#0284C7] dark:text-sky-400 min-w-[32px] text-right shrink-0">
                              {grp.timePct}%
                            </span>
                          </div>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300 bg-[#0284C7] dark:bg-sky-500"
                            style={{ width: `${Math.min(100, grp.timePct)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {!grp.hasDistance && !grp.hasTime && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs leading-tight">
                          <span className="truncate">
                            {grp.count > 0 ? (
                              <>
                                <span className="font-bold text-slate-900 dark:text-white">{grp.completedCount}</span>
                                <span className="font-normal text-slate-400 dark:text-slate-500">/{grp.count} {t('weekly.sessions')}</span>
                              </>
                            ) : (
                              <span className="font-normal text-slate-400 dark:text-slate-500">{t('weekly.noWorkouts')}</span>
                            )}
                          </span>
                          <span className="font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                            {grp.count > 0 ? `${grp.sessPct}%` : '0%'}
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${Math.min(100, grp.sessPct)}%`, backgroundColor: grp.color }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                ))}
              </div>
            )}

            {/* Circular Gauge Cumprimento Semanal */}
            <div className="bg-[#F4F6F9] dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 rounded-xl p-4 text-center font-sans">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                {t('weekly.weeklyCompliance')}
              </div>
              <div className="relative inline-flex items-center justify-center my-1">
                <svg className="w-28 h-28 transform -rotate-90">
                  <circle cx="56" cy="56" r="46" stroke="currentColor" className="text-slate-200 dark:text-slate-700" strokeWidth="8" fill="transparent" />
                  <circle
                    cx="56" cy="56" r="46" stroke="#F97316" strokeWidth="8" fill="transparent"
                    strokeDasharray="289"
                    strokeDashoffset={289 * (1 - Math.min(1, weekSummary.compliancePct / 100))}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute text-center">
                  <span className="text-2xl font-black font-sans tabular-nums text-slate-900 dark:text-white">{weekSummary.compliancePct}%</span>
                </div>
              </div>

              <div className="text-xs font-sans tabular-nums text-slate-500 dark:text-slate-400 mt-1">
                {weekSummary.totalWorkouts === 0
                  ? t('weekly.noSessionsWeek')
                  : t('weekly.completedPartialSummary', { done: weekSummary.completedCount, partial: weekSummary.partialCount })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Foco de Hoje & Ação Inteligente */}
      {weeklyActionFocus && (() => {
        if (weeklyActionFocus.kind === 'TODAY_PENDING') {
          const { workout: w, card } = weeklyActionFocus.primary;
          const metricsBits = [];
          if (card.planDist && card.planDist !== '0 km') metricsBits.push(card.planDist);
          if (w.plannedDurationMinutes > 0) metricsBits.push(`${w.plannedDurationMinutes} min`);
          if (card.planPace && !card.planPace.startsWith('0/')) metricsBits.push(card.planPace);
          if (w.plannedPowerWatts > 0) metricsBits.push(`${w.plannedPowerWatts}W`);

          return (
            <div className="p-3.5 sm:p-4 bg-[#111827] text-white rounded-2xl border border-slate-800 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3 font-sans">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                  <GoogleIcon name={card.schema.modality.icon} className="w-5 h-5 text-[#F97316]" />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#F97316] text-white">
                      {L('Foco de Hoje', "Today's Focus", 'Foco de Hoy')}
                    </span>
                    {weeklyActionFocus.extraTodayCount > 0 && (
                      <span className="text-[11px] font-medium text-slate-300 tabular-nums">
                        {L(`+${weeklyActionFocus.extraTodayCount} sessão hoje`, `+${weeklyActionFocus.extraTodayCount} session today`, `+${weeklyActionFocus.extraTodayCount} sesión hoy`)}
                      </span>
                    )}
                    {weeklyActionFocus.linkedEvent ? (
                      <span className="text-[11px] text-slate-400 truncate">
                        • {L(`Rumo a ${weeklyActionFocus.linkedEvent.title}`, `Road to ${weeklyActionFocus.linkedEvent.title}`, `Rumbo a ${weeklyActionFocus.linkedEvent.title}`)}
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/35 text-amber-200">
                        {L('Treino avulso', 'Standalone workout', 'Sesión libre')}
                      </span>
                    )}
                  </div>
                  <h4 className="font-bold text-sm sm:text-base font-['Outfit'] text-white truncate">
                    {w.title}
                  </h4>
                  {metricsBits.length > 0 && (
                    <p className="text-xs text-slate-300 tabular-nums">
                      {L('Meta:', 'Goal:', 'Meta:')} <strong className="text-white font-semibold">{metricsBits.join(' • ')}</strong>
                    </p>
                  )}
                  {!weeklyActionFocus.linkedEvent && weeklyActionFocus.upcomingEvent && (
                    <p className="text-[11px] text-amber-200/90 leading-snug pt-0.5">
                      {L(
                        `Fora da planilha de ${weeklyActionFocus.upcomingEvent.title} — controle o desgaste para não pesar nos treinos do evento.`,
                        `Outside ${weeklyActionFocus.upcomingEvent.title}'s plan — manage fatigue so it doesn't hurt your event workouts.`,
                        `Fuera del plan de ${weeklyActionFocus.upcomingEvent.title} — controla el desgaste para no afectar los entrenamientos del evento.`
                      )}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 select-none [-webkit-tap-highlight-color:transparent]">
                <WorkoutGuideButton
                  workoutId={w.id}
                  workoutDate={w.date}
                  workoutStatus={card.cardState}
                  targetGoalId={w.targetGoalId}
                  events={athleteEvents}
                  athleteId={athleteId}
                  title={w.title}
                  schema={card.schema}
                  sessionType={w.sessionType}
                  plannedValues={{
                    distanceKm: w.plannedDistanceKm != null ? String(w.plannedDistanceKm) : '',
                    durationMinutes: w.plannedDurationMinutes != null ? String(w.plannedDurationMinutes) : '',
                    pace: w.plannedPace || '',
                    heartRateZone: w.plannedHeartRateZone || '',
                    heartRateBpm: w.plannedHeartRateBpm != null ? String(w.plannedHeartRateBpm) : '',
                    cadence: w.plannedCadence != null ? String(w.plannedCadence) : '',
                    powerWatts: w.plannedPowerWatts != null ? String(w.plannedPowerWatts) : '',
                    ftpPercent: w.plannedFtpPercent != null ? String(w.plannedFtpPercent) : '',
                    borgScale: w.plannedBorgScale != null ? String(w.plannedBorgScale) : ''
                  }}
                  stage1Title={w.stage1Title}
                  stage1Desc={w.stage1Desc}
                  stage2Title={w.stage2Title}
                  stage2Desc={w.stage2Desc}
                  stage3Title={w.stage3Title}
                  stage3Desc={w.stage3Desc}
                  strengthBlocks={parseJsonSafe(w.strengthBlocksJson, [])}
                  systemDiagnosis={w.systemDiagnosis}
                />
                <button
                  type="button"
                  onClick={() => handleCompleteAsPlanned(w)}
                  className="min-h-[34px] px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{L('Marcar feito', 'Mark done', 'Marcar hecho')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectWorkout(w)}
                  className="min-h-[34px] px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition cursor-pointer"
                >
                  {L('Abrir', 'Open', 'Abrir')}
                </button>
                {weeklyActionFocus.replanEvent && onOpenEventReplan && (weeklyActionFocus.missedEventCount >= 2 || weeklyActionFocus.overAlertInWeek >= 1) && (
                  <button
                    type="button"
                    onClick={() => onOpenEventReplan(weeklyActionFocus.replanEvent)}
                    className="min-h-[34px] px-3 py-1.5 rounded-full bg-amber-500/20 border border-amber-400/40 hover:bg-amber-500/30 text-amber-200 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{L('Reajustar', 'Replan', 'Reajustar')}</span>
                  </button>
                )}
              </div>
            </div>
          );
        }

        if (weeklyActionFocus.kind === 'WEEK_ALERT') {
          const isOverload = weeklyActionFocus.preventionInWeek > 0 || weeklyActionFocus.overAlertInWeek > 0;
          return (
            <div className="p-3.5 sm:p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded-2xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-sans">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-500/20 border border-amber-300 dark:border-amber-600/50 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4.5 h-4.5 text-amber-700 dark:text-amber-300" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-amber-950 dark:text-amber-100 font-['Outfit']">
                    {isOverload
                      ? L('Atenção à carga desta semana', 'Watch this week load', 'Atención a la carga de esta semana')
                      : L('Ajuste recomendado na semana', 'Weekly adjustment recommended', 'Ajuste recomendado en la semana')}
                  </h4>
                  <p className="text-xs text-amber-900/90 dark:text-amber-200/85 mt-0.5 leading-relaxed">
                    {isOverload
                      ? L(
                          'Houve treino acima de 120% do planejado ou interrupção preventiva. Evite forçar amanhã e cuide da recuperação.',
                          'There was a workout above 120% of target or a preventive stop. Avoid pushing hard tomorrow and prioritize recovery.',
                          'Hubo una sesión por encima del 120% de lo planificado o una interrupción preventiva. Evita forzar mañana y prioriza la recuperación.'
                        )
                      : weeklyActionFocus.replanEvent
                        ? L(
                            `${weeklyActionFocus.missedInWeek} sessões ficaram sem execução nesta semana. Não tente dobrar treinos — recalibre os próximos dias pelo Evento.`,
                            `${weeklyActionFocus.missedInWeek} sessions were missed this week. Do not try to double up workouts — recalibrate upcoming days via the Event.`,
                            `${weeklyActionFocus.missedInWeek} sesiones quedaron sin realizar esta semana. No intentes doblar entrenamientos — recalibra los próximos días desde el Evento.`
                          )
                        : L(
                            `${weeklyActionFocus.missedInWeek} sessões ficaram sem execução nesta semana. Não tente compensar dobrando a carga nos próximos dias.`,
                            `${weeklyActionFocus.missedInWeek} sessions were missed this week. Do not try to compensate by doubling the load over the next days.`,
                            `${weeklyActionFocus.missedInWeek} sesiones quedaron sin realizar esta semana. No intentes compensar doblando la carga en los próximos días.`
                          )}
                  </p>
                </div>
              </div>
              {weeklyActionFocus.replanEvent && onOpenEventReplan && (
                <button
                  type="button"
                  onClick={() => onOpenEventReplan(weeklyActionFocus.replanEvent)}
                  className="min-h-[38px] px-4 py-2 rounded-xl bg-[#111827] hover:bg-[#F97316] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{L('Reajustar Próximos Treinos', 'Replan Upcoming Workouts', 'Reajustar Próximas Sesiones')}</span>
                </button>
              )}
            </div>
          );
        }

        if (weeklyActionFocus.kind === 'TODAY_DONE') {
          const firstDone = weeklyActionFocus.todayDone[0].workout;
          const isAvulsoDone = !weeklyActionFocus.linkedEvent;
          return (
            <div className="p-3.5 sm:p-4 bg-emerald-50/75 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/70 rounded-2xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-sans">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 border border-emerald-300 dark:border-emerald-700/50 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4.5 h-4.5 text-emerald-700 dark:text-emerald-300" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-bold text-sm text-emerald-950 dark:text-emerald-100 font-['Outfit']">
                      {isAvulsoDone
                        ? L('Treino avulso concluído!', 'Standalone workout completed!', '¡Sesión libre completada!')
                        : L('Missão de hoje cumprida!', "Today's mission accomplished!", '¡Misión de hoy cumplida!')}
                    </h4>
                    {isAvulsoDone && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200">
                        {L('Fora da planilha', 'Outside the plan', 'Fuera del plan')}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-emerald-900/85 dark:text-emerald-200/85 mt-0.5 leading-relaxed">
                    {L('Você concluiu ', 'You completed ', 'Has completado ')}<strong className="font-semibold">{firstDone.title}</strong>
                    {weeklyActionFocus.todayDone.length > 1
                      ? ` (${L(`+${weeklyActionFocus.todayDone.length - 1} sessão`, `+${weeklyActionFocus.todayDone.length - 1} session`, `+${weeklyActionFocus.todayDone.length - 1} sesión`)})`
                      : ''}.{' '}
                    {isAvulsoDone && weeklyActionFocus.upcomingEvent
                      ? L(
                          `Esse treino extra somou carga além do plano de ${weeklyActionFocus.upcomingEvent.title} — observe seu descanso para as próximas sessões do evento.`,
                          `This extra workout added load beyond ${weeklyActionFocus.upcomingEvent.title}'s plan — watch your recovery for upcoming event sessions.`,
                          `Esta sesión extra sumó carga más allá del plan de ${weeklyActionFocus.upcomingEvent.title} — cuida tu descanso para las próximas sesiones del evento.`
                        )
                      : L('Hidrate bem e priorize descanso até a próxima sessão.', 'Hydrate well and prioritize rest until your next session.', 'Hidrátate bien y prioriza el descanso hasta la próxima sesión.')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectWorkout(firstDone)}
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/50 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 text-xs font-semibold shrink-0 transition cursor-pointer"
              >
                {L('Ver detalhes', 'View details', 'Ver detalles')}
              </button>
            </div>
          );
        }

        // REST_DAY
        return (
          <div className="p-3.5 sm:p-4 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-sans">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-800/60 flex items-center justify-center shrink-0">
                <Activity className="w-4.5 h-4.5 text-sky-600 dark:text-sky-400" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-[#111827] dark:text-white font-['Outfit']">
                  {L('Hoje é dia de descanso programado', 'Today is a scheduled rest day', 'Hoy es día de descanso programado')}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                  {L('Sem treinos prescritos para hoje — aproveitar a pausa consolida o preparo físico dos últimos dias.', 'No prescribed workouts for today — taking this rest consolidates fitness gains from recent days.', 'Sin entrenamientos prescritos para hoy — aprovechar la pausa consolida tu estado físico reciente.')}
                </p>
              </div>
            </div>
            {onOpenNewWorkout && (
              <button
                type="button"
                onClick={() => onOpenNewWorkout(weeklyActionFocus.todayIso)}
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-orange-50 dark:hover:bg-orange-500/20 hover:text-[#EA580C] dark:hover:text-orange-300 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{L('Treino extra hoje', 'Extra workout today', 'Sesión extra hoy')}</span>
              </button>
            )}
          </div>
        );
      })()}
    </div>
  );
}
