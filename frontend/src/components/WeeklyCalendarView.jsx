import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Plus,
  RefreshCw,
  Share2,
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Activity,
  Heart,
  Wind,
  Clock,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Circle,
  MessageSquare,
  History,
  TrendingUp,
  Award,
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

import NewWorkoutModal from './NewWorkoutModal';
import GoogleIcon from './GoogleIcon';
import {
  getModalitySchema,
  matchesModalityFilter,
  parseJsonSafe
} from '../schemas/modalitySchema';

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
  if (!pace) return null;
  const cleaned = String(pace).replace(/\s+\//g, '/').trim();
  if (!cleaned || cleaned === '-') return null;
  return cleaned.includes('/') ? cleaned : `${cleaned}${defaultUnit}`;
};

const getShortIntensityLabel = (w) => {
  const zone = String(w.plannedHeartRateZone || '').toUpperCase();
  const sType = String(w.sessionType || '').toUpperCase();
  if (zone.includes('1') || sType.includes('REGEN') || sType.includes('LEVE')) return 'Leve';
  if (zone.includes('2') || sType.includes('BASE') || sType.includes('LONGO')) return 'Base';
  if (zone.includes('3') || sType.includes('TEMPO') || sType.includes('MODERAD')) return 'Mod.';
  if (zone.includes('4') || zone.includes('5') || sType.includes('INTERV') || sType.includes('TIRO') || sType.includes('FORTE') || sType.includes('HIIT')) return 'Forte';
  if (w.plannedBorgLabel) {
    const firstWord = String(w.plannedBorgLabel).trim().split(/\s+/)[0];
    return firstWord.charAt(0).toUpperCase() + firstWord.slice(1).toLowerCase();
  }
  if (w.plannedHeartRateBpm != null) return `${w.plannedHeartRateBpm} bpm`;
  return zone ? zone.replace(/ZONA\s*/i, 'Z') : 'Base';
};

// Helper schema-driven para o card compacto (color-coded) do calendário semanal
const getCompactWorkoutCardData = (w, exactDayDate, todayIso) => {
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
  let planPace = '0/km';
  let actPace = '--/km';
  if (group === 'SWIMMING') {
    planPace = normalizePaceDisplay(w.plannedPace, '/100m') || '0/100m';
    actPace = hasRealized ? (normalizePaceDisplay(w.actualPace, '/100m') || (isPartialZero ? '0/100m' : '--/100m')) : '--/100m';
  } else if (group === 'CYCLING') {
    planPace = w.plannedAvgSpeedKmh != null
      ? `${w.plannedAvgSpeedKmh}km/h`
      : (w.plannedPowerWatts != null ? `${w.plannedPowerWatts}W` : '0 km/h');
    actPace = hasRealized
      ? (w.actualAvgSpeedKmh != null
        ? `${w.actualAvgSpeedKmh}km/h`
        : (w.actualPowerWatts != null ? `${w.actualPowerWatts}W` : '-- km/h'))
      : '-- km/h';
  } else if (group === 'GYM_STRENGTH') {
    planPace = w.plannedBorgScale != null ? `RPE ${w.plannedBorgScale}` : 'Força / Core';
    actPace = hasRealized ? (w.actualRpe != null ? `RPE ${w.actualRpe}` : '--') : '--';
  } else {
    planPace = normalizePaceDisplay(w.plannedPace, '/km') || '0/km';
    actPace = hasRealized ? (normalizePaceDisplay(w.actualPace, '/km') || (isPartialZero ? '0/km' : '--/km')) : '--/km';
  }

  // Row 4: Intensidade (Esq) e FC Real (Dir)
  const planIntensity = getShortIntensityLabel(w);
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

  return {
    schema,
    cardState,
    completionPct,
    hasRealized,
    planDist,
    actDist,
    planDur,
    actDur,
    planPace,
    actPace,
    planIntensity,
    actHr,
    deltaLabel
  };
};

const PT_MONTHS_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

const FEEDBACK_FACES = [
  { value: 1, label: 'Ruim', icon: 'sentiment_very_dissatisfied', colorClass: 'text-rose-600 bg-rose-50', cornerClass: 'text-rose-600 bg-white ring-rose-300' },
  { value: 2, label: 'Mais ou menos', icon: 'sentiment_dissatisfied', colorClass: 'text-orange-500 bg-orange-50', cornerClass: 'text-orange-500 bg-white ring-orange-300' },
  { value: 3, label: 'Ok', icon: 'sentiment_neutral', colorClass: 'text-amber-500 bg-amber-50', cornerClass: 'text-amber-500 bg-white ring-amber-300' },
  { value: 4, label: 'Bom', icon: 'sentiment_satisfied', colorClass: 'text-emerald-600 bg-emerald-50', cornerClass: 'text-emerald-600 bg-white ring-emerald-300' },
  { value: 5, label: 'Muito bom', icon: 'sentiment_very_satisfied', colorClass: 'text-emerald-700 bg-emerald-100', cornerClass: 'text-emerald-700 bg-white ring-emerald-400' }
];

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

const formatWeekRangeLabel = (monday) => {
  const sunday = addDays(monday, 6);
  const startDay = String(monday.getDate()).padStart(2, '0');
  const endDay = String(sunday.getDate()).padStart(2, '0');
  const startMonth = PT_MONTHS_SHORT[monday.getMonth()];
  const endMonth = PT_MONTHS_SHORT[sunday.getMonth()];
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
export default function WeeklyCalendarView({ athleteId, athleteData = null, refreshTrigger = 0, onSelectWorkout, onViewMonthly, onOpenAnamnesis, onOpenEventPlanner, onOpenEventReplan }) {
  const [filterModality, setFilterModality] = useState('TODOS');
  const [weekStartDate, setWeekStartDate] = useState(() => getMondayOfWeek(new Date()));
  const [days, setDays] = useState([]);
  const [weeklyDiagnosis, setWeeklyDiagnosis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [athleteEvents, setAthleteEvents] = useState([]);
  const [selectedEventIdx, setSelectedEventIdx] = useState(0);
  const [eventsLoaded, setEventsLoaded] = useState(false);
  const [error, setError] = useState('');
  const [isNewWorkoutOpen, setIsNewWorkoutOpen] = useState(false);
  const [selectedDateForNew, setSelectedDateForNew] = useState(null);
  const [draggingWorkout, setDraggingWorkout] = useState(null);
  const [dragOverDayIdx, setDragOverDayIdx] = useState(null);
  const [moveToast, setMoveToast] = useState('');
  const [openFeedbackWorkoutId, setOpenFeedbackWorkoutId] = useState(null);
  const [openStatusWorkoutId, setOpenStatusWorkoutId] = useState(null);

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

  const fetchEventProgress = useCallback(async () => {
    if (!athleteId) return;
    try {
      const res = await fetch(`/api/events?athleteId=${athleteId}`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include'
      });
      if (res.ok) {
        const list = await res.json();
        setAthleteEvents(Array.isArray(list) ? list : []);
      }
    } catch (err) {
      console.warn('Erro ao carregar progresso dos eventos', err);
    } finally {
      setEventsLoaded(true);
    }
  }, [athleteId]);

  useEffect(() => {
    fetchWeeklyWorkouts();
  }, [fetchWeeklyWorkouts, refreshTrigger]);

  useEffect(() => {
    fetchEventProgress();
  }, [fetchEventProgress, refreshTrigger]);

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
        throw new Error(`Erro ao mover treino (${res.status})`);
      }

      const [y, m, dayPart] = targetDateIso.split('-');
      const targetLabel = targetDayIdx != null && ptDays[targetDayIdx]
        ? `${ptDays[targetDayIdx]} (${dayPart}/${m})`
        : `${dayPart}/${m}/${y}`;
      setMoveToast(`"${workout.title}" movido para ${targetLabel}`);
      setTimeout(() => setMoveToast(''), 3000);
      fetchWeeklyWorkouts();
    } catch (err) {
      setDays(prevDaysSnapshot);
      setError(err.message || 'Não foi possível mover o treino de dia.');
    }
  }, [days, weekStartDate, fetchWeeklyWorkouts]);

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
        throw new Error(`Erro ao concluir treino (${res.status})`);
      }
      setMoveToast(`"${workout.title}" concluído (realizado = planejado)!`);
      setTimeout(() => setMoveToast(''), 3000);
      fetchWeeklyWorkouts();
      fetchEventProgress();
    } catch (err) {
      setDays(prevDaysSnapshot);
      setError(err.message || 'Não foi possível concluir o treino como planejado.');
    }
  }, [days, fetchWeeklyWorkouts, fetchEventProgress]);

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
        throw new Error(`Erro ao marcar como não realizado (${res.status})`);
      }
      setMoveToast(`"${workout.title}" marcado como não realizado.`);
      setTimeout(() => setMoveToast(''), 3000);
      fetchWeeklyWorkouts();
      fetchEventProgress();
    } catch (err) {
      setDays(prevDaysSnapshot);
      setError(err.message || 'Não foi possível marcar o treino como não realizado.');
    }
  }, [days, fetchWeeklyWorkouts, fetchEventProgress]);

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
        throw new Error(`Erro ao salvar feedback (${res.status})`);
      }
      const face = FEEDBACK_FACES.find((f) => f.value === rating);
      setMoveToast(`Feedback "${face?.label || rating}" registrado!`);
      setTimeout(() => setMoveToast(''), 2500);
    } catch (err) {
      setDays(prevDaysSnapshot);
      setError(err.message || 'Não foi possível salvar seu feedback.');
    }
  }, [days]);

  const isCurrentWeek = formatIsoDate(weekStartDate) === formatIsoDate(getMondayOfWeek(new Date()));
  const isoWeekNumber = getIsoWeekNumber(weekStartDate);
  const weekRangeLabel = formatWeekRangeLabel(weekStartDate);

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
      { id: 'SWIMMING', label: 'Natação', icon: 'pool', color: '#0EA5E9', unit: 'm' },
      { id: 'CYCLING', label: 'Ciclismo', icon: 'directions_bike', color: '#10B981', unit: 'km' },
      { id: 'RUN_WALK', label: 'Corrida', icon: 'directions_run', color: '#F43F5E', unit: 'km' },
      { id: 'GYM_STRENGTH', label: 'Fortalecimento', icon: 'fitness_center', color: '#F59E0B', unit: 'sess' },
      { id: 'MULTISPORT', label: 'Multiesporte', icon: 'sync_alt', color: '#F97316', unit: 'km' }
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
        if (hasDistance) {
          if (g.unit === 'm') {
            const actM = Math.round(st.actualKm * 1000);
            const planM = Math.round(st.plannedKm * 1000);
            distLabel = planM > 0 ? `${actM}m / ${planM}m` : `${actM}m`;
          } else {
            distLabel = st.plannedKm > 0
              ? `${formatKm(st.actualKm)} / ${formatKm(st.plannedKm)} km`
              : `${formatKm(st.actualKm)} km`;
          }
        }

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
          sessPct
        };
      })
      .filter(g => g.id !== 'MULTISPORT' || g.count > 0);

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
      compliancePct,
      groups
    };
  }, [days]);

  // 💡 Filtragem local de treinos usando schema de grupos de modalidade
  const getFilteredDays = () => {
    if (filterModality === 'TODOS') return days;

    return days.map(day => ({
      ...day,
      workouts: day.workouts.filter(w => matchesModalityFilter(w.modality, filterModality))
    }));
  };

  const activeDays = getFilteredDays();

  const orderedEvents = useMemo(() => {
    if (!athleteEvents?.length) return [];
    const todayIso = formatIsoDate(new Date());
    const upcoming = athleteEvents
      .filter((ev) => ev.targetDate && ev.targetDate >= todayIso)
      .sort((a, b) => String(a.targetDate).localeCompare(String(b.targetDate)));
    const past = athleteEvents
      .filter((ev) => !ev.targetDate || ev.targetDate < todayIso)
      .sort((a, b) => String(b.targetDate || '').localeCompare(String(a.targetDate || '')));
    return [...upcoming, ...past];
  }, [athleteEvents]);

  const safeEventIdx = orderedEvents.length > 0 ? selectedEventIdx % orderedEvents.length : 0;
  const activeEvent = orderedEvents.length > 0 ? orderedEvents[safeEventIdx] : null;

  if (loading) {
    return <div className="p-8 text-center text-slate-500 font-['IBM_Plex_Mono']">⟳ Carregando telemetria semanal...</div>;
  }

  return (
    <div className="max-w-[1720px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4 sm:space-y-6">

      {/* 1. Controls, Filters & Event Loading Bar */}
      <div className="bg-white p-3 sm:p-3.5 rounded-xl border border-slate-200 shadow-sm space-y-3">
        {/* Linha Superior: Navegação Semanal + Legenda + Novo Treino */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <div className="flex bg-slate-100 p-0.5 rounded-lg font-['IBM_Plex_Mono'] text-xs font-semibold">
              <button className="px-3 py-1.5 rounded-md bg-[#111827] text-white shadow-sm">
                Semanal
              </button>
              <button
                onClick={onViewMonthly}
                className="px-3 py-1.5 rounded-md text-slate-600 hover:text-slate-900"
              >
                Mensal
              </button>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2 py-1 rounded-lg">
              <button
                type="button"
                onClick={handlePrevWeek}
                title="Semana anterior"
                aria-label="Semana anterior"
                className="p-1 hover:bg-slate-200 rounded text-slate-600 transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-['IBM_Plex_Mono'] text-xs font-bold text-slate-800 px-1.5 flex items-center gap-1.5 whitespace-nowrap">
                <CalendarIcon className="w-3.5 h-3.5 text-[#F97316]" />
                Sem {isoWeekNumber} • {weekRangeLabel}
              </span>
              <button
                type="button"
                onClick={handleNextWeek}
                title="Próxima semana"
                aria-label="Próxima semana"
                className="p-1 hover:bg-slate-200 rounded text-slate-600 transition cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleGoToCurrentWeek}
              className={`font-['IBM_Plex_Mono'] font-bold text-xs px-2.5 py-1.5 rounded-md border transition cursor-pointer ${
                isCurrentWeek
                  ? 'bg-orange-50 text-[#EA580C] border-orange-200'
                  : 'bg-slate-100 hover:bg-orange-50 text-slate-700 hover:text-[#EA580C] border-slate-200 hover:border-orange-200'
              }`}
            >
              Hoje
            </button>
          </div>

          <div className="flex items-center justify-between xl:justify-end gap-2.5 flex-wrap">
            <div className="hidden lg:flex items-center gap-1.5 text-[10px] font-['IBM_Plex_Mono'] text-slate-700">
              <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 font-bold text-[#064E3B] whitespace-nowrap">
                <span className="w-2.5 h-2.5 rounded-full bg-[#86EFAC] border border-[#15803D]/50 shrink-0"></span>
                Realizado
              </span>
              <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-yellow-50 border border-yellow-200 font-bold text-[#713F12] whitespace-nowrap">
                <span className="w-2.5 h-2.5 rounded-full bg-[#FDE047] border border-amber-500/50 shrink-0"></span>
                Parcial
              </span>
              <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-orange-50 border border-orange-200 font-bold text-[#C2410C] whitespace-nowrap">
                <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-r from-[#F97316] to-[#DC2626] shrink-0"></span>
                Excedido
              </span>
              <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-rose-50 border border-rose-200 font-bold text-[#B91C1C] whitespace-nowrap">
                <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444] shrink-0"></span>
                Não Realizado
              </span>
              <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-slate-100 border border-slate-200 font-bold text-slate-600 whitespace-nowrap">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300 border border-slate-400/50 shrink-0"></span>
                A Fazer
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedDateForNew(null);
                setIsNewWorkoutOpen(true);
              }}
              className="bg-[#F97316] hover:bg-[#EA580C] text-white text-xs py-2 px-3.5 rounded-lg font-bold font-['Outfit'] flex items-center gap-1.5 transition shadow-xs cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Novo Treino
            </button>
          </div>
        </div>

        {/* Linha Inferior: Filtros à esquerda + "LOADING" Evolução do Evento à direita */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2.5 border-t border-slate-100">
          {/* Modality Filter Chips */}
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 lg:pb-0 text-xs font-medium">
            <span className="text-slate-400 font-['IBM_Plex_Mono'] text-[11px] font-bold shrink-0">FILTRAR:</span>
            {['TODOS', 'CORRIDA', 'CICLISMO', 'NATAÇÃO', 'FORÇA', 'MULTISPORT'].map((mod) => (
              <button
                key={mod}
                onClick={() => setFilterModality(mod)}
                className={`px-3 py-1 rounded-full text-xs whitespace-nowrap transition cursor-pointer ${filterModality === mod
                  ? 'bg-[#111827] text-[#F97316] font-bold shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
              >
                {mod}
              </button>
            ))}
          </div>

          {/* Right Side: Event Evolution Loading Bar */}
          {activeEvent ? (() => {
            const pct = Math.max(0, Math.min(100, Number(activeEvent.progressPct ?? 0)));
            const totalW = Number(activeEvent.totalWorkoutsCount ?? 0);
            const completedW = Number(activeEvent.completedWorkoutsCount ?? 0);
            const partialW = Number(activeEvent.partialWorkoutsCount ?? 0);
            const missedW = Number(activeEvent.missedWorkoutsCount ?? 0);
            const executedKm = Number(activeEvent.executedTotalKm ?? 0);
            const plannedKm = Number(activeEvent.plannedTotalKm ?? 0);
            const executedMin = Number(activeEvent.executedTotalMinutes ?? 0);
            const plannedMin = Number(activeEvent.plannedTotalMinutes ?? 0);
            const daysLeft = activeEvent.daysRemaining;
            const todayIso = formatIsoDate(new Date());
            const isPast = activeEvent.targetDate && activeEvent.targetDate < todayIso;
            const countdownLabel = isPast
              ? 'Encerrado'
              : daysLeft === 0
                ? 'Hoje!'
                : daysLeft === 1
                  ? 'Falta 1d'
                  : `Faltam ${daysLeft ?? 0}d`;

            const barFillClass = pct >= 100
              ? 'bg-gradient-to-r from-[#15803D] to-emerald-500'
              : pct >= 50
                ? 'bg-gradient-to-r from-[#F97316] via-amber-500 to-emerald-500'
                : 'bg-gradient-to-r from-[#F97316] to-amber-400';

            return (
              <div
                onClick={() => {
                  if (onOpenEventReplan) onOpenEventReplan(activeEvent);
                  else onOpenEventPlanner?.();
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (onOpenEventReplan) onOpenEventReplan(activeEvent);
                    else onOpenEventPlanner?.();
                  }
                }}
                title="Clique para abrir ou reajustar os próximos treinos deste evento"
                className="w-full lg:w-[410px] xl:w-[450px] shrink-0 bg-slate-50/90 hover:bg-orange-50/40 border border-slate-200 hover:border-orange-300 rounded-xl px-3 py-2 transition cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Trophy className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
                    <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold uppercase tracking-wider text-slate-400 shrink-0 hidden sm:inline">
                      Evento:
                    </span>
                    <span className="text-xs font-['Outfit'] font-extrabold text-[#111827] truncate group-hover:text-[#EA580C] transition">
                      {activeEvent.title}
                    </span>
                    <span className={`text-[10px] font-['IBM_Plex_Mono'] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                      isPast
                        ? 'bg-slate-200 text-slate-600'
                        : daysLeft <= 7
                          ? 'bg-orange-100 text-[#EA580C]'
                          : 'bg-white border border-slate-200 text-slate-600'
                    }`}>
                      {countdownLabel}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {orderedEvents.length > 1 && (
                      <div className="flex items-center bg-white border border-slate-200 rounded-md overflow-hidden" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => setSelectedEventIdx((prev) => (prev - 1 + orderedEvents.length) % orderedEvents.length)}
                          title="Evento anterior"
                          aria-label="Evento anterior"
                          className="p-0.5 hover:bg-slate-100 text-slate-500 cursor-pointer"
                        >
                          <ChevronLeft className="w-3 h-3" />
                        </button>
                        <span className="px-1 text-[9px] font-['IBM_Plex_Mono'] font-bold text-slate-500">
                          {safeEventIdx + 1}/{orderedEvents.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedEventIdx((prev) => (prev + 1) % orderedEvents.length)}
                          title="Próximo evento"
                          aria-label="Próximo evento"
                          className="p-0.5 hover:bg-slate-100 text-slate-500 cursor-pointer"
                        >
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    )}

                    <span className={`font-['IBM_Plex_Mono'] text-xs font-black tabular-nums ${
                      pct >= 100 ? 'text-[#15803D]' : 'text-[#EA580C]'
                    }`}>
                      {pct}%
                    </span>
                  </div>
                </div>

                {/* Barra de Loading da Evolução do Evento */}
                <div className="relative h-2.5 w-full bg-slate-200/80 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ease-out relative overflow-hidden ${barFillClass}`}
                    style={{ width: `${pct}%`, minWidth: pct > 0 ? '8px' : '0px' }}
                  >
                    {pct > 0 && pct < 100 && (
                      <div className="absolute inset-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent event-loading-shimmer" />
                    )}
                  </div>
                  <div className="pointer-events-none absolute inset-y-0 left-1/4 w-px bg-white/60" />
                  <div className="pointer-events-none absolute inset-y-0 left-2/4 w-px bg-white/60" />
                  <div className="pointer-events-none absolute inset-y-0 left-3/4 w-px bg-white/60" />
                </div>

                <div className="mt-1 flex items-center justify-between gap-2 text-[10px] font-['IBM_Plex_Mono'] text-slate-500">
                  <span className="truncate">
                    <strong className="text-slate-700">{completedW}/{totalW}</strong> treinos
                    {partialW > 0 ? ` • ${partialW} parc.` : ''}
                    {missedW > 0 ? ` • ${missedW} não` : ''}
                  </span>
                  <span className="shrink-0 font-semibold text-slate-600">
                    {plannedKm > 0
                      ? `${formatKm(executedKm)} / ${formatKm(plannedKm)} km`
                      : `${formatMinutesToHours(executedMin)} / ${formatMinutesToHours(plannedMin)}`}
                  </span>
                </div>
              </div>
            );
          })() : eventsLoaded ? (
            <button
              type="button"
              onClick={() => onOpenEventPlanner?.()}
              className="w-full lg:w-auto shrink-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-dashed border-orange-300 bg-orange-50/60 hover:bg-orange-100/70 text-xs font-['IBM_Plex_Mono'] font-bold text-[#EA580C] transition cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5 text-[#F97316]" />
              Criar Evento e acompanhar evolução
            </button>
          ) : null}
        </div>
      </div>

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
              aria-label="Fechar notificação"
              className="ml-1 p-1 rounded-lg text-current opacity-65 hover:opacity-100 hover:bg-black/5 transition cursor-pointer shrink-0"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* 3. 7-Day Columns Grid & Right Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

        {/* 7 Columns Grid */}
        <div className="lg:col-span-9 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-7 gap-0 rounded-xl border border-slate-200 overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-slate-200 bg-white">
          {activeDays.map((day, dayIdx) => {
            const exactDayDate = formatIsoDate(addDays(weekStartDate, dayIdx));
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
                  ? 'bg-orange-100/70 ring-2 ring-inset ring-[#F97316]'
                  : day.isToday
                    ? 'bg-orange-50/30 ring-2 ring-inset ring-[#F97316]'
                    : 'bg-slate-50/40'
              }`}
            >
              {/* Day Header Cell */}
              <div className={`px-2 py-2 border-b flex items-center justify-between ${day.isToday ? 'bg-[#111827] text-white border-slate-800' : 'bg-white border-slate-200'
                }`}>
                <div>
                  <div className={`text-[10px] font-['IBM_Plex_Mono'] font-bold uppercase tracking-wider ${day.isToday ? 'text-[#F97316]' : 'text-slate-500'
                    }`}>
                    {day.dayName}
                  </div>
                  <div className={`text-base font-extrabold font-['Outfit'] leading-none ${day.isToday ? 'text-white' : 'text-[#111827]'
                    }`}>
                    {day.dateNum} <span className="text-xs font-normal text-slate-400">{day.month}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      setSelectedDateForNew(exactDayDate);
                      setIsNewWorkoutOpen(true);
                    }}
                    title={`Adicionar treino na ${day.dayName}`}
                    className={`p-1 rounded transition ${
                      day.isToday 
                        ? 'hover:bg-slate-800 text-slate-400 hover:text-white' 
                        : 'hover:bg-slate-100 text-slate-400 hover:text-slate-800'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  {day.isToday && <span className="w-2.5 h-2.5 rounded-full bg-[#F97316] animate-pulse"></span>}
                  {day.badge && !day.isToday && (
                    <span className="text-[9px] font-['IBM_Plex_Mono'] font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                      {day.badge}
                    </span>
                  )}
                </div>
              </div>

              {/* Workouts Stack */}
              <div className={`p-1.5 space-y-2 flex-1 ${day.workouts && day.workouts.length > 0 ? 'min-h-[84px]' : 'min-h-[48px]'} sm:min-h-[200px] xl:min-h-[350px] flex flex-col`}>
                {day.workouts && day.workouts.length > 0 ? (
                  day.workouts.map((w) => {
                    const todayIso = formatIsoDate(new Date());
                    const card = getCompactWorkoutCardData(w, exactDayDate, todayIso);
                    const brokenPrs = parseJsonSafe(w.brokenRecordsJson, []);

                    const headerClass =
                      card.cardState === 'COMPLETED'
                        ? 'bg-[#86EFAC] text-[#064E3B]'
                        : card.cardState === 'PARTIAL'
                          ? 'bg-[#FDE047] text-[#713F12]'
                          : card.cardState === 'OVER_ALERT'
                            ? 'bg-gradient-to-r from-[#F97316] to-[#DC2626] text-white'
                            : card.cardState === 'MISSED'
                              ? 'bg-[#EF4444] text-white'
                              : 'bg-slate-200 text-[#111827]';

                    const centerIconColor = 'text-black';

                    const actualPrimaryColor =
                      card.cardState === 'COMPLETED'
                        ? 'text-[#15803D] font-bold'
                        : card.cardState === 'PARTIAL'
                          ? 'text-[#B45309] font-bold'
                          : card.cardState === 'OVER_ALERT'
                            ? 'text-[#EA580C] font-bold'
                            : card.cardState === 'MISSED' && card.hasRealized
                              ? 'text-[#DC2626] font-bold'
                              : 'text-slate-400';

                    const isBeingDragged = draggingWorkout?.workout?.id === w.id;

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
                        title={`${w.title} (arraste para outro dia ou use os ícones do topo)`}
                        className={`relative bg-white rounded-xl shadow-sm border cursor-grab active:cursor-grabbing hover:shadow-md transition-all group pb-0.5 ${
                          openFeedbackWorkoutId === w.id || openStatusWorkoutId === w.id ? 'z-30' : ''
                        } ${
                          isBeingDragged
                            ? 'opacity-45 scale-[0.97] ring-2 ring-[#F97316]'
                            : card.cardState === 'OVER_ALERT'
                              ? 'border-[#EA580C]/70 hover:border-[#EA580C]'
                              : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {/* 1. Banner Superior por Status + Ícone da Modalidade + Seletor de Feedback */}
                        <div className={`${headerClass} rounded-t-[11px] px-2.5 py-1.5 grid grid-cols-3 items-center`}>
                          <div className="relative flex items-center justify-start" data-card-popover onClick={(e) => e.stopPropagation()}>
                            {(() => {
                              const isCompletedOrPartial = card.cardState === 'COMPLETED' || card.cardState === 'PARTIAL';
                              const isOver = card.cardState === 'OVER_ALERT';
                              const isMissed = card.cardState === 'MISSED';

                              const statusButtonClass = card.cardState === 'COMPLETED'
                                ? 'text-[#15803D] bg-white ring-1 ring-emerald-300 shadow-sm'
                                : card.cardState === 'PARTIAL'
                                  ? 'text-amber-600 bg-white ring-1 ring-amber-300 shadow-sm'
                                  : isOver
                                    ? 'text-[#EA580C] bg-white ring-1 ring-orange-300 shadow-sm'
                                    : isMissed
                                      ? 'text-[#DC2626] bg-white ring-1 ring-rose-300 shadow-sm'
                                      : 'text-slate-500 bg-white/80 ring-1 ring-slate-300';

                              const statusTitle = card.cardState === 'COMPLETED'
                                ? 'Realizado (clique para alterar)'
                                : isMissed
                                  ? 'Não realizado (clique para alterar)'
                                  : 'A Fazer / Parcial (clique para marcar Realizado ou Não realizado)';

                              return (
                                <>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setOpenFeedbackWorkoutId(null);
                                      setOpenStatusWorkoutId((prev) => (prev === w.id ? null : w.id));
                                    }}
                                    title={statusTitle}
                                    aria-label={statusTitle}
                                    className={`p-0.5 rounded-full hover:scale-110 transition cursor-pointer flex items-center justify-center ${statusButtonClass}`}
                                  >
                                    {isCompletedOrPartial ? (
                                      <GoogleIcon name="check_circle" filled className="w-4 h-4" />
                                    ) : isOver ? (
                                      <GoogleIcon name="warning" filled className="w-4 h-4" />
                                    ) : isMissed ? (
                                      <GoogleIcon name="cancel" filled className="w-4 h-4" />
                                    ) : (
                                      <GoogleIcon name="schedule" className="w-4 h-4" />
                                    )}
                                  </button>

                                  {openStatusWorkoutId === w.id && (
                                    <div
                                      className="absolute left-0 top-full mt-2 z-50 bg-white border border-slate-200 rounded-2xl shadow-2xl p-2 flex items-center gap-1.5 animate-fade-in"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setOpenStatusWorkoutId(null);
                                          handleCompleteAsPlanned(w);
                                        }}
                                        title="Realizei como planejado"
                                        aria-label="Realizei como planejado"
                                        className={`p-1.5 rounded-xl flex items-center justify-center transition cursor-pointer hover:scale-110 ${
                                          card.cardState === 'COMPLETED'
                                            ? 'text-[#15803D] bg-emerald-100 ring-2 ring-emerald-400 scale-105'
                                            : 'text-[#15803D] bg-emerald-50 hover:bg-emerald-100'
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
                                        title="Não realizado"
                                        aria-label="Não realizado"
                                        className={`p-1.5 rounded-xl flex items-center justify-center transition cursor-pointer hover:scale-110 ${
                                          card.cardState === 'MISSED'
                                            ? 'text-[#DC2626] bg-rose-100 ring-2 ring-rose-400 scale-105'
                                            : 'text-[#DC2626] bg-rose-50 hover:bg-rose-100'
                                        }`}
                                      >
                                        <GoogleIcon name="cancel" filled className="w-8 h-8" />
                                      </button>
                                    </div>
                                  )}
                                </>
                              );
                            })()}
                          </div>

                          <div className="flex items-center justify-center">
                            <GoogleIcon
                              name={card.schema.modality.icon}
                              className={`w-10 h-10 flex items-center justify-center ${centerIconColor} transition-transform duration-200 group-hover:scale-110`}
                              style={{ fontSize: '42px', lineHeight: 1 }}
                            />
                          </div>

                          <div className="relative flex items-center justify-end" data-card-popover onClick={(e) => e.stopPropagation()}>
                            {(() => {
                              const ratedFace = FEEDBACK_FACES.find((f) => f.value === w.feedbackRating);
                              const canRate = card.hasRealized || card.cardState === 'MISSED';
                              if (!canRate) {
                                return <span className="w-4" />;
                              }

                              let currentFaceIcon = null;
                              let currentFilled = false;
                              let currentLabel = 'Clique para avaliar o treino (1 a 5)';

                              if (ratedFace) {
                                currentFaceIcon = ratedFace.icon;
                                currentFilled = true;
                                currentLabel = `Feedback: ${ratedFace.label} (clique para alterar)`;
                              } else if (card.cardState === 'COMPLETED') {
                                currentFaceIcon = 'sentiment_satisfied';
                              } else if (card.cardState === 'PARTIAL') {
                                currentFaceIcon = 'sentiment_neutral';
                              } else if (card.cardState === 'OVER_ALERT') {
                                currentFaceIcon = 'local_fire_department';
                                currentFilled = true;
                              } else if (card.cardState === 'MISSED') {
                                currentFaceIcon = 'sentiment_dissatisfied';
                              }

                              return (
                                <>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setOpenStatusWorkoutId(null);
                                      setOpenFeedbackWorkoutId((prev) => (prev === w.id ? null : w.id));
                                    }}
                                    title={currentLabel}
                                    aria-label={currentLabel}
                                    className={`rounded-full hover:scale-110 transition cursor-pointer flex items-center justify-center ${
                                      ratedFace
                                        ? `p-0.5 shadow-sm ring-1 ${ratedFace.cornerClass}`
                                        : `p-0.5 hover:bg-black/10 ${card.cardState === 'OVER_ALERT' ? 'text-amber-200' : ''}`
                                    }`}
                                  >
                                    <GoogleIcon name={currentFaceIcon} filled={currentFilled} className="w-4 h-4" />
                                  </button>

                                  {openFeedbackWorkoutId === w.id && (
                                    <div
                                      className="absolute right-0 top-full mt-2 z-50 bg-white border border-slate-200 rounded-2xl shadow-2xl p-2 flex items-center gap-1.5 animate-fade-in"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      {FEEDBACK_FACES.map((face) => {
                                        const isSelected = w.feedbackRating === face.value;
                                        return (
                                          <button
                                            key={face.value}
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleFeedbackRating(w, face.value);
                                            }}
                                            title={face.label}
                                            aria-label={`Feedback: ${face.label}`}
                                            className={`p-1.5 rounded-xl flex items-center justify-center transition cursor-pointer hover:scale-110 ${
                                              isSelected
                                                ? `${face.colorClass} ring-2 ring-current/35 scale-105`
                                                : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                                            }`}
                                          >
                                            <GoogleIcon name={face.icon} filled={isSelected} className="w-8 h-8" />
                                          </button>
                                        );
                                      })}
                                    </div>
                                  )}
                                </>
                              );
                            })()}
                          </div>
                        </div>

                        {/* Título compacto do treino (maior no mobile) */}
                        <div className="px-3 sm:px-2 pt-2 sm:pt-1.5 pb-1.5 sm:pb-1 border-b border-slate-100 text-sm sm:text-[11px] font-bold font-['Outfit'] text-[#111827] truncate text-center">
                          {w.title}
                        </div>

                        {/* Selo Visual: Novo Recorde Pessoal (RP) */}
                        {brokenPrs.length > 0 && (
                          <div
                            title={brokenPrs.map(p => `${p.title}: ${p.displayValue}`).join(' • ')}
                            className="bg-gradient-to-r from-amber-300 via-amber-400 to-[#F97316] text-[#111827] px-2 py-1 sm:py-0.5 text-[11px] sm:text-[9px] font-['IBM_Plex_Mono'] font-black tracking-wide flex items-center justify-center gap-1 border-b border-amber-500/40"
                          >
                            <Trophy className="w-3.5 h-3.5 sm:w-3 sm:h-3 text-[#111827]" />
                            <span className="truncate">
                              {brokenPrs.length === 1
                                ? `NOVO RP • ${brokenPrs[0].displayValue}`
                                : `${brokenPrs.length} NOVOS RPs`}
                            </span>
                          </div>
                        )}

                        {/* 2. Grade Comparativa Compacta (mesma estrutura no Mobile e Desktop, fontes mais legíveis no Mobile) */}
                        <div className="px-4 sm:px-2 py-2.5 sm:py-2 space-y-2 sm:space-y-1.5 font-['IBM_Plex_Mono'] text-[13px] sm:text-[11px] tabular-nums">
                          {/* Linha 1: Distância / Volume */}
                          <div className="grid grid-cols-[1fr_40px_1fr] sm:grid-cols-[1fr_20px_1fr] items-center gap-1">
                            <span className="text-center text-[#111827] font-semibold truncate">{card.planDist}</span>
                            <span className="flex items-center justify-center text-[#111827]">
                              <GoogleIcon name="add_road" filled className="w-8 h-8 sm:w-3.5 sm:h-3.5 text-[30px] sm:text-[15px]" />
                            </span>
                            <span className={`text-center truncate ${actualPrimaryColor}`}>{card.actDist}</span>
                          </div>

                          {/* Linha 2: Duração */}
                          <div className="grid grid-cols-[1fr_40px_1fr] sm:grid-cols-[1fr_20px_1fr] items-center gap-1">
                            <span className="text-center text-[#111827] font-medium truncate">{card.planDur}</span>
                            <span className="flex items-center justify-center text-[#111827]">
                              <GoogleIcon name="timer" className="w-8 h-8 sm:w-3.5 sm:h-3.5 text-[30px] sm:text-[15px]" />
                            </span>
                            <span className={`text-center truncate ${actualPrimaryColor}`}>{card.actDur}</span>
                          </div>

                          {/* Linha 3: Pace / Velocidade / RPE */}
                          <div className="grid grid-cols-[1fr_40px_1fr] sm:grid-cols-[1fr_20px_1fr] items-center gap-1">
                            <span className="text-center text-[#111827] font-medium truncate">{card.planPace}</span>
                            <span className="flex items-center justify-center text-yellow-500">
                              <GoogleIcon name="bolt" filled className="w-8 h-8 sm:w-3.5 sm:h-3.5 text-[30px] sm:text-[15px]" />
                            </span>
                            <span className={`text-center truncate ${actualPrimaryColor}`}>{card.actPace}</span>
                          </div>

                          {/* Linha 4: Zona/Intensidade e Frequência Cardíaca */}
                          <div className="grid grid-cols-[1fr_40px_1fr] sm:grid-cols-[1fr_20px_1fr] items-center gap-1">
                            <span className="text-center text-[#111827] font-semibold truncate">{card.planIntensity}</span>
                            <span className="flex items-center justify-center text-red-500">
                              <GoogleIcon name="favorite" filled className="w-8 h-8 sm:w-3.5 sm:h-3.5 text-[30px] sm:text-[15px]" />
                            </span>
                            <span className={`text-center truncate ${card.hasRealized ? 'text-[#111827] font-semibold' : 'text-slate-400'}`}>
                              {card.actHr}
                            </span>
                          </div>

                          {/* Linha Inferior: Delta e Selo de Status */}
                          <div className="grid grid-cols-2 items-center gap-1 pt-0.5">
                            <div className="flex items-center justify-center">
                              {card.deltaLabel && (
                                <span
                                  className={`text-[10px] sm:text-[8px] font-bold px-2 sm:px-1.5 py-0.5 rounded-full leading-none ${
                                    card.cardState === 'COMPLETED'
                                      ? 'bg-[#15803D] text-white'
                                      : card.cardState === 'OVER_ALERT'
                                        ? 'bg-[#EA580C] text-white'
                                        : 'bg-slate-400 text-white'
                                  }`}
                                >
                                  {card.deltaLabel}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center justify-center">
                              {card.cardState === 'COMPLETED' ? (
                                <span className="text-[10px] sm:text-[8px] font-extrabold px-2.5 sm:px-2 py-0.5 rounded-full bg-[#15803D] text-white leading-none whitespace-nowrap">
                                  CUMPRIDO
                                </span>
                              ) : card.cardState === 'PARTIAL' ? (
                                <span className="text-[10px] sm:text-[8px] font-extrabold px-2 sm:px-1.5 py-0.5 rounded-full bg-[#CA8A04] text-white leading-none whitespace-nowrap">
                                  {card.completionPct != null ? `PARCIAL ${card.completionPct}%` : 'INCOMPLETO'}
                                </span>
                              ) : card.cardState === 'OVER_ALERT' ? (
                                <span className="text-[10px] sm:text-[8px] font-extrabold px-2 sm:px-1.5 py-0.5 rounded-full bg-gradient-to-r from-[#EA580C] to-[#DC2626] text-white leading-none whitespace-nowrap">
                                  ALERTA +{card.completionPct - 100}%
                                </span>
                              ) : card.cardState === 'MISSED' ? (
                                <span className="text-[10px] sm:text-[8px] font-extrabold px-2 sm:px-1.5 py-0.5 rounded-full bg-[#B91C1C] text-white leading-none whitespace-nowrap">
                                  {card.completionPct != null && card.completionPct > 0 ? `< 20% (${card.completionPct}%)` : 'NÃO REALIZADO'}
                                </span>
                              ) : (
                                <span className="text-[10px] sm:text-[8px] font-bold px-2.5 sm:px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 leading-none whitespace-nowrap">
                                  PLANEJADO
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div
                    onClick={() => {
                      setSelectedDateForNew(exactDayDate);
                      setIsNewWorkoutOpen(true);
                    }}
                    className={`flex-1 flex flex-col items-center justify-center p-2.5 sm:p-3 border-2 border-dashed rounded-xl text-center transition cursor-pointer group min-h-[84px] sm:min-h-[120px] ${
                      isDropTarget
                        ? 'border-[#F97316] bg-orange-100/80 text-[#EA580C]'
                        : 'border-slate-200 hover:border-[#F97316] hover:bg-orange-50/30'
                    }`}
                  >
                    {isDropTarget ? (
                      <span className="text-[11px] font-['IBM_Plex_Mono'] font-extrabold text-[#EA580C]">
                        Soltar treino aqui
                      </span>
                    ) : (
                      <>
                        <Plus className="w-5 h-5 text-slate-300 group-hover:text-[#F97316] mb-1 transition" />
                        <span className="text-[10px] font-['IBM_Plex_Mono'] text-slate-400 group-hover:text-slate-800 font-semibold">
                          Adicionar Treino
                        </span>
                      </>
                    )}
                  </div>
                )}

                {day.workouts && day.workouts.length > 0 && isDropTarget && (
                  <div className="p-2 border-2 border-dashed border-[#F97316] bg-orange-100/80 rounded-xl text-center text-[10px] font-['IBM_Plex_Mono'] font-extrabold text-[#EA580C]">
                    Soltar treino aqui
                  </div>
                )}
              </div>
            </div>
            );
          })}
        </div>

        {/* Right Sidebar: Resumo da Semana */}
        <div className="lg:col-span-3 space-y-4">
          <div className="bg-white p-5 border border-slate-200 rounded-2xl space-y-5 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase tracking-wider">
                  ACUMULADOR • SEM {isoWeekNumber}
                </span>
                <h3 className="text-lg font-bold font-['Outfit'] text-[#111827] leading-tight">
                  Resumo da Semana
                </h3>
              </div>
              <span className="bg-[#F97316] text-white font-['IBM_Plex_Mono'] text-xs font-black px-2 py-1 rounded">
                {weekSummary.completedCount}/{weekSummary.totalWorkouts}
              </span>
            </div>

            {/* Real Volume (Tempo & Distância Separados) & TSS Totals */}
            <div className="space-y-2.5 font-['IBM_Plex_Mono']">
              {(weekSummary.totalPlannedMin > 0 || weekSummary.totalActualMin > 0) && (
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="text-slate-500 font-bold uppercase flex items-center gap-1">
                      <Clock className="w-3 h-3 text-[#111827]" />
                      TEMPO SEMANAL
                    </span>
                    <span className="font-extrabold text-[#111827]">
                      {formatMinutesToHours(weekSummary.totalActualMin)}
                      {weekSummary.totalPlannedMin > 0 && (
                        <span className="text-slate-400 font-normal"> / {formatMinutesToHours(weekSummary.totalPlannedMin)}</span>
                      )}
                      <span className="ml-1.5 text-[#F97316]">{weekSummary.totalTimePct}%</span>
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#111827] transition-all duration-300"
                      style={{ width: `${Math.min(100, weekSummary.totalTimePct)}%` }}
                    />
                  </div>
                </div>
              )}

              {(weekSummary.totalPlannedKm > 0 || weekSummary.totalActualKm > 0) && (
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="text-slate-500 font-bold uppercase flex items-center gap-1">
                      <Ruler className="w-3 h-3 text-[#06B6D4]" />
                      DISTÂNCIA SEMANAL
                    </span>
                    <span className="font-extrabold text-[#111827]">
                      {formatKm(weekSummary.totalActualKm)}
                      {weekSummary.totalPlannedKm > 0 && (
                        <span className="text-slate-400 font-normal"> / {formatKm(weekSummary.totalPlannedKm)}</span>
                      )} km
                      <span className="ml-1.5 text-[#06B6D4]">{weekSummary.totalDistPct}%</span>
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#06B6D4] transition-all duration-300"
                      style={{ width: `${Math.min(100, weekSummary.totalDistPct)}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 flex items-center justify-between text-[10px]">
                <span className="text-slate-500 font-bold uppercase">TSS EXEC / PLAN</span>
                <span className="font-extrabold text-[#111827]">
                  {weekSummary.totalActualTss}
                  <span className="text-slate-400 font-normal"> / {weekSummary.totalPlannedTss} pts</span>
                </span>
              </div>
            </div>

            {/* Dynamic Progress Bars by Modality Group (Ícone à esquerda + Tempo & Distância Separados) */}
            <div className="space-y-3">
              {weekSummary.groups.map((grp) => (
                <div
                  key={grp.id}
                  title={`${grp.label} • ${grp.completedCount}/${grp.count} sessões`}
                  className="flex items-center gap-3 pb-2.5 border-b border-slate-100 last:border-b-0 last:pb-0"
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                      grp.count > 0 ? 'bg-slate-50 border-slate-200' : 'bg-slate-50/50 border-slate-100 opacity-50'
                    }`}
                  >
                    <GoogleIcon
                      name={grp.icon}
                      className="w-6 h-6"
                      style={{ color: grp.count > 0 ? grp.color : '#94A3B8' }}
                    />
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5 font-['IBM_Plex_Mono']">
                    {grp.hasDistance && (
                      <div className="space-y-0.5">
                        <div className="flex items-center justify-between text-[10px] gap-1.5">
                          <span className="text-slate-500 font-semibold">Distância</span>
                          <span className="font-bold text-[#B45309] ml-auto truncate">{grp.distLabel}</span>
                          <span className="font-bold text-[#B45309] min-w-[30px] text-right">
                            {grp.distPct}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-200/80 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300 bg-[#B45309]"
                            style={{ width: `${Math.min(100, grp.distPct)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {grp.hasTime && (
                      <div className="space-y-0.5">
                        <div className="flex items-center justify-between text-[10px] gap-1.5">
                          <span className="text-slate-500 font-semibold">Tempo</span>
                          <span className="font-bold text-[#0284C7] ml-auto truncate">{grp.timeLabel}</span>
                          <span className="font-bold text-[#0284C7] min-w-[30px] text-right">
                            {grp.timePct}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-200/80 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300 bg-[#0284C7]"
                            style={{ width: `${Math.min(100, grp.timePct)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {!grp.hasDistance && !grp.hasTime && (
                      <div className="space-y-0.5">
                        <div className="flex items-center justify-between text-[10px] gap-1.5">
                          <span className="text-slate-400 font-semibold">
                            {grp.count > 0 ? `${grp.completedCount}/${grp.count} sess` : 'Sem treinos'}
                          </span>
                          <span className="font-bold text-slate-400">
                            {grp.count > 0 ? `${grp.sessPct}%` : '0%'}
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-200/80 rounded-full overflow-hidden">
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

            {/* Circular Gauge Cumprimento Semanal */}
            <div className="bg-[#F4F6F9] border border-slate-200 rounded-xl p-4 text-center">
              <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase tracking-wider mb-2">
                CUMPRIMENTO SEMANAL
              </div>
              <div className="relative inline-flex items-center justify-center my-1">
                <svg className="w-28 h-28 transform -rotate-90">
                  <circle cx="56" cy="56" r="46" stroke="#E2E8F0" strokeWidth="8" fill="transparent" />
                  <circle
                    cx="56" cy="56" r="46" stroke="#F97316" strokeWidth="8" fill="transparent"
                    strokeDasharray="289"
                    strokeDashoffset={289 * (1 - Math.min(1, weekSummary.compliancePct / 100))}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute text-center">
                  <span className="text-2xl font-black font-['Outfit'] text-[#111827]">{weekSummary.compliancePct}%</span>
                </div>
              </div>

              <div className="text-[10px] font-['IBM_Plex_Mono'] text-slate-500 mt-1">
                {weekSummary.totalWorkouts === 0
                  ? 'Sem sessões nesta semana'
                  : `${weekSummary.completedCount} concluídas • ${weekSummary.partialCount} parciais`}
              </div>

              <button className="w-full mt-3 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold py-2 px-3 rounded-lg border border-slate-300 transition flex items-center justify-center gap-2">
                <Award className="w-3.5 h-3.5 text-[#F97316]" />
                Feedback do Treinador
              </button>
            </div>
          </div>
        </div>
      </div>
      {/* 4. Bottom Trainer Diagnosis Bar */}
      <div className="p-4 sm:p-5 bg-white border border-slate-200 border-l-4 border-l-[#F97316] flex flex-col md:flex-row items-start md:items-center justify-between gap-4 rounded-xl shadow-sm">
        <div className="flex items-start gap-3.5">
          <div className="w-9 h-9 rounded-full bg-[#F97316]/20 border border-[#F97316] flex items-center justify-center shrink-0 mt-0.5">
            <Activity className="w-5 h-5 text-[#C2410C]" />
          </div>
          <div>
            <h4 className="font-bold text-sm text-[#111827] font-['Outfit']">
              Diagnóstico da Semana pelo Treinador
            </h4>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5 font-['Inter'] leading-relaxed">
              {weeklyDiagnosis?.coachDiagnosisNotes
                ? weeklyDiagnosis.coachDiagnosisNotes
                : weekSummary.totalWorkouts > 0
                  ? `Semana ${isoWeekNumber}: ${weekSummary.completedCount} de ${weekSummary.totalWorkouts} sessões concluídas (${formatKm(weekSummary.totalActualKm)} km de ${formatKm(weekSummary.totalPlannedKm)} km planejados • ${formatMinutesToHours(weekSummary.totalActualMin)} realizados). Compliance atual em ${weekSummary.compliancePct}%.`
                  : `Semana ${isoWeekNumber} (${weekRangeLabel}) ainda sem sessões registradas. Clique em "Novo Treino" para prescrever os treinos da semana.`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 w-full md:w-auto shrink-0 justify-end">
          <button className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold py-2 px-3.5 rounded-lg transition flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5 text-[#F97316]" />
            Abrir Chat com {athleteData?.athlete?.name?.split(' ')[0] || 'Treinador'}
          </button>
          <button className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold py-2 px-3.5 rounded-lg border border-slate-300 transition flex items-center gap-1.5">
            <History className="w-3.5 h-3.5" />
            Histórico Completo
          </button>
        </div>
      </div>

      {/* Modal de Cadastro de Novo Treino com Persistência no Postgres */}
      <NewWorkoutModal
        isOpen={isNewWorkoutOpen}
        onClose={() => setIsNewWorkoutOpen(false)}
        onWorkoutCreated={() => {
          fetchWeeklyWorkouts();
          fetchEventProgress();
        }}
        athleteId={athleteId}
        defaultDate={selectedDateForNew}
      />

    </div>
  );
}
