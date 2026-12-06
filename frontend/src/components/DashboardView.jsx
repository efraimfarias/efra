import React, { useState, useEffect, useMemo } from 'react';
import {
  Activity,
  BarChart2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  HeartPulse,
  Route,
  Sparkles,
  TrendingUp,
  Trophy,
  X
} from './GoogleIcon';
import GoogleIcon from './GoogleIcon';
import { getModalitySchema, matchesModalityFilter } from '../schemas/modalitySchema';
import { useI18n } from '../i18n/I18nContext';

const PT_MONTHS_FULL = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];
const PT_MONTHS_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

const MODALITY_FILTER_OPTIONS = [
  { id: 'TODOS', label: 'Todas', color: '#111827' },
  { id: 'RUN_WALK', label: 'Corrida', color: '#F43F5E' },
  { id: 'CYCLING', label: 'Ciclismo', color: '#10B981' },
  { id: 'SWIMMING', label: 'Natação', color: '#06B6D4' },
  { id: 'GYM_STRENGTH', label: 'Força', color: '#F59E0B' },
  { id: 'MULTISPORT', label: 'Multiesporte', color: '#F97316' }
];

const STATUS_FILTER_OPTIONS = [
  { id: 'ALL', label: 'Todos' },
  { id: 'TRAINED', label: 'Treinados' },
  { id: 'MISSED', label: 'Não Realizados' },
  { id: 'PLANNED', label: 'Planejados (Futuros)' }
];

const toLocalIsoDate = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const getMondayOfWeek = (d = new Date()) => {
  const date = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  return date;
};

const addDays = (date, days) => {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + days);
  return d;
};

const formatDateBr = (iso) => {
  if (!iso || !iso.includes('-')) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

const formatMinutesToHours = (mins) => {
  const total = Math.max(0, Math.round(mins || 0));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
};

const formatKm = (val) => {
  const num = Number(val || 0);
  return num >= 100 || Number.isInteger(num) ? String(Math.round(num)) : num.toFixed(1);
};

// Classificação consistente com os cards do calendário semanal
const classifyWorkout = (w, todayIso) => {
  const hasPosDist = w.actualDistanceKm != null && Number(w.actualDistanceKm) > 0;
  const hasPosDur =
    (w.actualDurationMinutes != null && Number(w.actualDurationMinutes) > 0) ||
    (w.actualDurationSeconds != null && Number(w.actualDurationSeconds) > 0);
  const hasPosActual =
    hasPosDist ||
    hasPosDur ||
    Boolean(w.actualPace) ||
    (w.actualHeartRateAvg != null && Number(w.actualHeartRateAvg) > 0) ||
    (w.actualPowerWatts != null && Number(w.actualPowerWatts) > 0);

  let ratio = null;
  if (w.plannedDistanceKm != null && Number(w.plannedDistanceKm) > 0 && w.actualDistanceKm != null) {
    ratio = Number(w.actualDistanceKm) / Number(w.plannedDistanceKm);
  } else if (w.plannedDurationMinutes != null && Number(w.plannedDurationMinutes) > 0) {
    const actMin =
      w.actualDurationMinutes != null
        ? Number(w.actualDurationMinutes)
        : (w.actualDurationSeconds != null ? Number(w.actualDurationSeconds) / 60 : null);
    if (actMin != null) ratio = actMin / Number(w.plannedDurationMinutes);
  }

  let state = 'PLANNED';
  if (ratio !== null) {
    if (ratio > 1.2) state = 'OVER_ALERT';
    else if (ratio < 0.2) state = 'MISSED';
    else if (ratio < 0.99 || w.status === 'PARTIAL') state = 'PARTIAL';
    else state = 'COMPLETED';
  } else if (w.status === 'MISSED') {
    state = 'MISSED';
  } else if (w.status === 'PARTIAL') {
    state = 'PARTIAL';
  } else if (w.status === 'COMPLETED') {
    state = 'COMPLETED';
  } else if (w.date && w.date < todayIso && !hasPosActual) {
    state = 'MISSED';
  } else if (hasPosActual) {
    state = 'COMPLETED';
  }

  const isTrained = state === 'COMPLETED' || state === 'PARTIAL' || state === 'OVER_ALERT';
  return { state, isTrained, ratio };
};

// Lightweight Interactive SVG Donut / Pie Chart
function DonutChart({ segments, centerTop, centerBottom, hoveredIdx, onHover }) {
  const total = segments.reduce((acc, s) => acc + s.value, 0);
  const size = 190;
  const strokeWidth = 26;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  if (total <= 0) {
    return (
      <div className="h-[190px] flex flex-col items-center justify-center text-slate-400 font-['IBM_Plex_Mono'] text-xs">
        <GoogleIcon name="pie_chart" className="w-8 h-8 mb-1 opacity-40" />
        <span>Sem dados no filtro</span>
      </div>
    );
  }

  let cumulativeOffset = 0;

  return (
    <div className="relative flex items-center justify-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="#F1F5F9"
          strokeWidth={strokeWidth}
        />
        {segments.map((seg, idx) => {
          if (seg.value <= 0) return null;
          const pct = seg.value / total;
          const dash = pct * circumference;
          const gap = Math.max(0, circumference - dash);
          const offset = -cumulativeOffset;
          cumulativeOffset += dash;
          const isHovered = hoveredIdx === idx;

          return (
            <circle
              key={seg.id}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="transparent"
              stroke={seg.color}
              strokeWidth={isHovered ? strokeWidth + 5 : strokeWidth}
              strokeDasharray={`${dash} ${gap}`}
              strokeDashoffset={offset}
              className="transition-all duration-300 cursor-pointer"
              onMouseEnter={() => onHover(idx)}
              onMouseLeave={() => onHover(null)}
            />
          );
        })}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-4">
        <span className="text-2xl font-black font-['Outfit'] text-[#111827] leading-none">
          {hoveredIdx !== null && segments[hoveredIdx]
            ? `${Math.round((segments[hoveredIdx].value / total) * 100)}%`
            : centerTop}
        </span>
        <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase mt-1 truncate max-w-[110px]">
          {hoveredIdx !== null && segments[hoveredIdx]
            ? segments[hoveredIdx].label
            : centerBottom}
        </span>
      </div>
    </div>
  );
}

// Lightweight Responsive SVG Evolution Chart (Planned vs Realized Area + Line)
function EvolutionChart({ series, metricKey, unitLabel }) {
  const [hoverIdx, setHoverIdx] = useState(null);

  if (!series || series.length === 0) {
    return (
      <div className="h-[230px] flex flex-col items-center justify-center text-slate-400 font-['IBM_Plex_Mono'] text-xs">
        <TrendingUp className="w-8 h-8 mb-1 opacity-40" />
        <span>Nenhum treino encontrado para gerar evolução</span>
      </div>
    );
  }

  const width = 680;
  const height = 220;
  const padL = 42;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const plannedKey = `planned_${metricKey}`;
  const actualKey = `actual_${metricKey}`;

  const rawMax = Math.max(
    1,
    ...series.map(pt => Math.max(Number(pt[plannedKey] || 0), Number(pt[actualKey] || 0)))
  );
  const maxVal = metricKey === 'adherence' ? 100 : Math.ceil(rawMax * 1.15);

  const getX = (i) => {
    if (series.length === 1) return padL + innerW / 2;
    return padL + (i / (series.length - 1)) * innerW;
  };
  const getY = (val) => padT + innerH - (Math.min(maxVal, Math.max(0, Number(val || 0))) / maxVal) * innerH;

  const actualPoints = series.map((pt, i) => `${getX(i)},${getY(pt[actualKey])}`).join(' ');
  const plannedPoints = series.map((pt, i) => `${getX(i)},${getY(pt[plannedKey])}`).join(' ');

  const areaPath =
    series.length > 1
      ? `M ${getX(0)},${padT + innerH} L ${actualPoints.split(' ').join(' L ')} L ${getX(series.length - 1)},${padT + innerH} Z`
      : '';

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(f => ({
    val: Math.round(maxVal * f),
    y: padT + innerH - f * innerH
  }));

  const labelStep = series.length > 14 ? Math.ceil(series.length / 8) : series.length > 8 ? 2 : 1;
  const activePt = hoverIdx !== null ? series[hoverIdx] : null;

  return (
    <div className="relative">
      {activePt && (
        <div className="mb-2 px-3 py-1.5 bg-[#111827] text-white rounded-lg text-[11px] font-['IBM_Plex_Mono'] flex flex-wrap items-center justify-between gap-2 shadow-sm">
          <span className="font-bold text-[#F97316]">{activePt.fullLabel || activePt.label}</span>
          <div className="flex items-center gap-3">
            <span>
              Plan: <strong>{Math.round((activePt[plannedKey] || 0) * 10) / 10} {unitLabel}</strong>
            </span>
            <span className="text-emerald-400">
              Real: <strong>{Math.round((activePt[actualKey] || 0) * 10) / 10} {unitLabel}</strong>
            </span>
            <span className="text-slate-300">({activePt.count} sessões)</span>
          </div>
        </div>
      )}

      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[195px] sm:h-[230px] min-w-[330px] sm:min-w-[420px]">
          <defs>
            <linearGradient id="efraOrangeArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F97316" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#F97316" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Y Labels */}
          {yTicks.map((t, i) => (
            <g key={i}>
              <line
                x1={padL}
                y1={t.y}
                x2={width - padR}
                y2={t.y}
                stroke="#E2E8F0"
                strokeDasharray={i === 0 ? undefined : '3 3'}
              />
              <text
                x={padL - 6}
                y={t.y + 3}
                textAnchor="end"
                className="fill-slate-400 text-[10px] font-['IBM_Plex_Mono']"
              >
                {t.val}
              </text>
            </g>
          ))}

          {/* Planned Dashed Line */}
          {series.length > 1 && (
            <polyline
              fill="none"
              stroke="#94A3B8"
              strokeWidth="2"
              strokeDasharray="5 4"
              points={plannedPoints}
            />
          )}

          {/* Actual Area + Solid Line */}
          {series.length > 1 && <path d={areaPath} fill="url(#efraOrangeArea)" />}
          {series.length > 1 && (
            <polyline
              fill="none"
              stroke="#F97316"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={actualPoints}
            />
          )}

          {/* Data Points & X-axis labels */}
          {series.map((pt, i) => {
            const cx = getX(i);
            const cyAct = getY(pt[actualKey]);
            const cyPlan = getY(pt[plannedKey]);
            const isHovered = hoverIdx === i;

            return (
              <g
                key={pt.key}
                className="cursor-pointer"
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
              >
                {/* Invisible wider hit target */}
                <rect x={cx - 14} y={padT} width="28" height={innerH} fill="transparent" />

                {isHovered && (
                  <line x1={cx} y1={padT} x2={cx} y2={padT + innerH} stroke="#F97316" strokeOpacity="0.35" />
                )}

                <circle
                  cx={cx}
                  cy={cyPlan}
                  r={isHovered ? 4 : 2.5}
                  fill="#94A3B8"
                />
                <circle
                  cx={cx}
                  cy={cyAct}
                  r={isHovered ? 5.5 : 3.8}
                  fill="#F97316"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />

                {(i % labelStep === 0 || i === series.length - 1) && (
                  <text
                    x={cx}
                    y={height - 8}
                    textAnchor="middle"
                    className={`text-[10px] font-['IBM_Plex_Mono'] ${
                      isHovered ? 'fill-[#F97316] font-bold' : 'fill-slate-500'
                    }`}
                  >
                    {pt.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export default function DashboardView({ athleteId = 1, refreshTrigger = 0, onSelectWorkout }) {
  const { t, monthsFull, monthsShort } = useI18n();
  const [workouts, setWorkouts] = useState([]);
  const [loadMetrics, setLoadMetrics] = useState(null);
  const [loading, setLoading] = useState(true);

  // Filters
  const [periodMode, setPeriodMode] = useState('month'); // 'day' | 'week' | 'month' | 'all'
  const [selectedDay, setSelectedDay] = useState(() => toLocalIsoDate());
  const [weekMonday, setWeekMonday] = useState(() => getMondayOfWeek(new Date()));
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [filterModality, setFilterModality] = useState('TODOS');
  const [filterStatus, setFilterStatus] = useState('ALL');

  // Interactive chart toggles
  const [evolutionMetric, setEvolutionMetric] = useState('distance'); // 'distance' | 'duration' | 'tss' | 'adherence'
  const [donutMode, setDonutMode] = useState('status'); // 'status' | 'modality'
  const [hoveredDonutIdx, setHoveredDonutIdx] = useState(null);
  const [barMetric, setBarMetric] = useState('distance'); // 'distance' | 'duration' | 'count'

  const todayIso = useMemo(() => toLocalIsoDate(), []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      fetch(`/api/workouts?athleteId=${athleteId}`, { credentials: 'include' })
        .then(res => (res.ok ? res.json() : [])),
      fetch(`/api/calendar/load-metrics?athleteId=${athleteId}`, { credentials: 'include' })
        .then(res => (res.ok ? res.json() : null))
        .catch(() => null)
    ])
      .then(([data, metrics]) => {
        if (active) {
          setWorkouts(Array.isArray(data) ? data : []);
          setLoadMetrics(metrics);
        }
      })
      .catch(() => {
        if (active) {
          setWorkouts([]);
          setLoadMetrics(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [athleteId, refreshTrigger]);

  // Period Navigation Helpers
  const shiftMonth = (delta) => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const next = new Date(y, m - 1 + delta, 1);
    setSelectedMonth(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`);
  };

  const shiftDay = (delta) => {
    const [y, m, d] = selectedDay.split('-').map(Number);
    const next = new Date(y, m - 1, d + delta);
    setSelectedDay(toLocalIsoDate(next));
  };

  const periodRange = useMemo(() => {
    if (periodMode === 'day') {
      return { start: selectedDay, end: selectedDay, label: formatDateBr(selectedDay) };
    }
    if (periodMode === 'week') {
      const start = toLocalIsoDate(weekMonday);
      const sunday = addDays(weekMonday, 6);
      const end = toLocalIsoDate(sunday);
      const label = `${String(weekMonday.getDate()).padStart(2, '0')} ${monthsShort[weekMonday.getMonth()]} - ${String(sunday.getDate()).padStart(2, '0')} ${monthsShort[sunday.getMonth()]}`;
      return { start, end, label };
    }
    if (periodMode === 'month') {
      const [y, m] = selectedMonth.split('-').map(Number);
      const start = `${y}-${String(m).padStart(2, '0')}-01`;
      const lastDay = new Date(y, m, 0).getDate();
      const end = `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
      return { start, end, label: `${monthsFull[m - 1]} ${y}` };
    }
    return { start: null, end: null, label: t('dashboard.periods.all') };
  }, [periodMode, selectedDay, weekMonday, selectedMonth, monthsShort, monthsFull, t]);

  // Step 1 filter: Period + Modality (keeps Status breakdown accurate for counts)
  const periodAndModalityWorkouts = useMemo(() => {
    return workouts.filter((w) => {
      if (periodRange.start && periodRange.end) {
        if (!w.date || w.date < periodRange.start || w.date > periodRange.end) return false;
      }
      if (!matchesModalityFilter(w.modality, filterModality)) return false;
      return true;
    });
  }, [workouts, periodRange, filterModality]);

  // Step 2 filter: Status (Treinado vs Não Realizado)
  const filteredWorkouts = useMemo(() => {
    return periodAndModalityWorkouts
      .map((w) => ({ ...w, _cls: classifyWorkout(w, todayIso) }))
      .filter((w) => {
        if (filterStatus === 'TRAINED') return w._cls.isTrained;
        if (filterStatus === 'MISSED') return w._cls.state === 'MISSED';
        if (filterStatus === 'PLANNED') return w._cls.state === 'PLANNED';
        return true;
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [periodAndModalityWorkouts, filterStatus, todayIso]);

  // Counts for Status filter pills
  const statusCounts = useMemo(() => {
    let all = 0;
    let trained = 0;
    let missed = 0;
    let planned = 0;
    for (const w of periodAndModalityWorkouts) {
      const c = classifyWorkout(w, todayIso);
      all++;
      if (c.isTrained) trained++;
      else if (c.state === 'MISSED') missed++;
      else planned++;
    }
    return { all, trained, missed, planned };
  }, [periodAndModalityWorkouts, todayIso]);

  // Core KPI Aggregations
  const kpis = useMemo(() => {
    let plannedKm = 0;
    let actualKm = 0;
    let plannedMin = 0;
    let actualMin = 0;
    let plannedTss = 0;
    let actualTss = 0;
    let hrSum = 0;
    let hrCount = 0;
    let completedCount = 0;
    let partialCount = 0;
    let overAlertCount = 0;
    let missedCount = 0;
    let futureCount = 0;

    for (const w of filteredWorkouts) {
      const st = w._cls.state;
      if (st === 'COMPLETED') completedCount++;
      else if (st === 'PARTIAL') partialCount++;
      else if (st === 'OVER_ALERT') overAlertCount++;
      else if (st === 'MISSED') missedCount++;
      else futureCount++;

      plannedKm += Number(w.plannedDistanceKm || 0);
      actualKm += Number(w.actualDistanceKm || 0);
      plannedMin += Number(w.plannedDurationMinutes || 0);
      actualMin += Number(w.actualDurationMinutes || 0);
      plannedTss += Number(w.plannedTss || 0);
      actualTss += Number(w.actualTss || 0);
      if (w.actualHeartRateAvg != null && Number(w.actualHeartRateAvg) > 0) {
        hrSum += Number(w.actualHeartRateAvg);
        hrCount++;
      }
    }

    const dueSessions = filteredWorkouts.length - futureCount;
    const trainedTotal = completedCount + partialCount + overAlertCount;
    const adherencePct = dueSessions > 0 ? Math.round((trainedTotal / dueSessions) * 100) : 0;

    return {
      total: filteredWorkouts.length,
      trainedTotal,
      completedCount,
      partialCount,
      overAlertCount,
      missedCount,
      futureCount,
      adherencePct,
      plannedKm,
      actualKm,
      plannedMin,
      actualMin,
      plannedTss,
      actualTss,
      avgHr: hrCount > 0 ? Math.round(hrSum / hrCount) : null
    };
  }, [filteredWorkouts]);

  // Donut Segments (Status vs Modality)
  const donutSegments = useMemo(() => {
    if (donutMode === 'status') {
      return [
        { id: 'COMPLETED', label: 'Cumprido', value: kpis.completedCount, color: '#10B981' },
        { id: 'PARTIAL', label: 'Parcial', value: kpis.partialCount, color: '#F59E0B' },
        { id: 'OVER_ALERT', label: 'Alerta (+20%)', value: kpis.overAlertCount, color: '#EA580C' },
        { id: 'MISSED', label: 'Não Realizado', value: kpis.missedCount, color: '#EF4444' },
        { id: 'PLANNED', label: 'Planejado', value: kpis.futureCount, color: '#94A3B8' }
      ].filter(s => s.value > 0);
    }

    const modGroups = [
      { id: 'RUN_WALK', label: 'Corrida', color: '#F43F5E', value: 0 },
      { id: 'CYCLING', label: 'Ciclismo', color: '#10B981', value: 0 },
      { id: 'SWIMMING', label: 'Natação', color: '#06B6D4', value: 0 },
      { id: 'GYM_STRENGTH', label: 'Força', color: '#F59E0B', value: 0 },
      { id: 'MULTISPORT', label: 'Multiesporte', color: '#F97316', value: 0 }
    ];
    for (const w of filteredWorkouts) {
      const schemaId = getModalitySchema(w.modality).id;
      const target = modGroups.find(g => g.id === schemaId);
      if (target) target.value += 1;
    }
    return modGroups.filter(g => g.value > 0);
  }, [donutMode, kpis, filteredWorkouts]);

  // Grouped Bar Data by Modality Group
  const modalityBars = useMemo(() => {
    const groups = [
      { id: 'RUN_WALK', label: 'Corrida', color: '#F43F5E', plannedDist: 0, actualDist: 0, plannedMin: 0, actualMin: 0, plannedCount: 0, trainedCount: 0 },
      { id: 'CYCLING', label: 'Ciclismo', color: '#10B981', plannedDist: 0, actualDist: 0, plannedMin: 0, actualMin: 0, plannedCount: 0, trainedCount: 0 },
      { id: 'SWIMMING', label: 'Natação', color: '#06B6D4', plannedDist: 0, actualDist: 0, plannedMin: 0, actualMin: 0, plannedCount: 0, trainedCount: 0 },
      { id: 'GYM_STRENGTH', label: 'Força', color: '#F59E0B', plannedDist: 0, actualDist: 0, plannedMin: 0, actualMin: 0, plannedCount: 0, trainedCount: 0 },
      { id: 'MULTISPORT', label: 'Multi', color: '#F97316', plannedDist: 0, actualDist: 0, plannedMin: 0, actualMin: 0, plannedCount: 0, trainedCount: 0 }
    ];

    for (const w of filteredWorkouts) {
      const g = groups.find(item => item.id === getModalitySchema(w.modality).id);
      if (!g) continue;
      g.plannedDist += Number(w.plannedDistanceKm || 0);
      g.actualDist += Number(w.actualDistanceKm || 0);
      g.plannedMin += Number(w.plannedDurationMinutes || 0);
      g.actualMin += Number(w.actualDurationMinutes || 0);
      g.plannedCount += 1;
      if (w._cls.isTrained) g.trainedCount += 1;
    }

    return groups.filter(g => g.plannedCount > 0);
  }, [filteredWorkouts]);

  // Evolution Time Series
  const evolutionSeries = useMemo(() => {
    const buckets = new Map();
    const sorted = [...filteredWorkouts].sort((a, b) => (a.date || '').localeCompare(b.date || ''));

    for (const w of sorted) {
      if (!w.date) continue;
      let key = w.date;
      let label = w.date.slice(8, 10) + '/' + w.date.slice(5, 7);
      let fullLabel = formatDateBr(w.date);

      if (periodMode === 'all') {
        key = w.date.slice(0, 7); // YYYY-MM
        const [y, m] = key.split('-').map(Number);
        label = `${PT_MONTHS_SHORT[m - 1]}/${String(y).slice(2)}`;
        fullLabel = `${PT_MONTHS_FULL[m - 1]} ${y}`;
      }

      if (!buckets.has(key)) {
        buckets.set(key, {
          key,
          label,
          fullLabel,
          count: 0,
          trained: 0,
          planned_distance: 0,
          actual_distance: 0,
          planned_duration: 0,
          actual_duration: 0,
          planned_tss: 0,
          actual_tss: 0,
          planned_adherence: 100,
          actual_adherence: 0
        });
      }

      const b = buckets.get(key);
      b.count += 1;
      if (w._cls.isTrained) b.trained += 1;
      b.planned_distance += Number(w.plannedDistanceKm || 0);
      b.actual_distance += Number(w.actualDistanceKm || 0);
      b.planned_duration += Number(w.plannedDurationMinutes || 0);
      b.actual_duration += Number(w.actualDurationMinutes || 0);
      b.planned_tss += Number(w.plannedTss || 0);
      b.actual_tss += Number(w.actualTss || 0);
      b.actual_adherence = b.count > 0 ? Math.round((b.trained / b.count) * 100) : 0;
    }

    return Array.from(buckets.values());
  }, [filteredWorkouts, periodMode]);

  const maxBarValue = useMemo(() => {
    if (modalityBars.length === 0) return 1;
    const vals = modalityBars.map((g) => {
      if (barMetric === 'distance') return Math.max(g.plannedDist, g.actualDist);
      if (barMetric === 'duration') return Math.max(g.plannedMin, g.actualMin);
      return Math.max(g.plannedCount, g.trainedCount);
    });
    return Math.max(1, ...vals);
  }, [modalityBars, barMetric]);

  const clearFilters = () => {
    setPeriodMode('month');
    const now = new Date();
    setSelectedMonth(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);
    setFilterModality('TODOS');
    setFilterStatus('ALL');
  };

  if (loading) {
    return (
      <div className="p-10 text-center text-slate-500 font-['IBM_Plex_Mono'] text-sm">
        ⟳ Carregando indicadores e gráficos de performance...
      </div>
    );
  }

  const evolutionUnit =
    evolutionMetric === 'distance' ? 'km' : evolutionMetric === 'duration' ? 'min' : evolutionMetric === 'tss' ? 'TSS' : '%';

  return (
    <div className="max-w-[1720px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5">
      {/* 1. Header Banner & Period Switcher */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#111827] border-2 border-[#F97316] flex items-center justify-center text-[#F97316] shrink-0">
            <BarChart2 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold font-['Outfit'] text-[#111827]">
                {t('dashboard.title')}
              </h1>
              <span className="bg-[#F97316] text-white text-[10px] font-['IBM_Plex_Mono'] font-extrabold px-2 py-0.5 rounded uppercase">
                {periodRange.label}
              </span>
            </div>
            <p className="text-xs text-slate-500 font-['IBM_Plex_Mono'] mt-0.5">
              {t('dashboard.subtitle')}
            </p>
          </div>
        </div>

        {/* Period Granularity & Date Picker */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex bg-slate-100 p-1 rounded-xl font-['IBM_Plex_Mono'] text-xs font-bold">
            {[
              { id: 'day', label: t('dashboard.periods.day') },
              { id: 'week', label: t('dashboard.periods.week') },
              { id: 'month', label: t('dashboard.periods.month') },
              { id: 'all', label: t('dashboard.periods.all') }
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriodMode(p.id)}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  periodMode === p.id
                    ? 'bg-[#111827] text-[#F97316] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {periodMode === 'month' && (
            <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 px-2 py-1 rounded-xl">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="p-1 hover:bg-slate-200 rounded-lg text-slate-600 cursor-pointer"
                title="Mês anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
                className="bg-transparent text-xs font-['IBM_Plex_Mono'] font-bold text-[#111827] px-1 focus:outline-none cursor-pointer"
              />
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="p-1 hover:bg-slate-200 rounded-lg text-slate-600 cursor-pointer"
                title="Próximo mês"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {periodMode === 'week' && (
            <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 px-2 py-1 rounded-xl">
              <button
                type="button"
                onClick={() => setWeekMonday(prev => addDays(prev, -7))}
                className="p-1 hover:bg-slate-200 rounded-lg text-slate-600 cursor-pointer"
                title="Semana anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-['IBM_Plex_Mono'] font-bold text-[#111827] px-2 whitespace-nowrap">
                {periodRange.label}
              </span>
              <button
                type="button"
                onClick={() => setWeekMonday(prev => addDays(prev, 7))}
                className="p-1 hover:bg-slate-200 rounded-lg text-slate-600 cursor-pointer"
                title="Próxima semana"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {periodMode === 'day' && (
            <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 px-2 py-1 rounded-xl">
              <button
                type="button"
                onClick={() => shiftDay(-1)}
                className="p-1 hover:bg-slate-200 rounded-lg text-slate-600 cursor-pointer"
                title="Dia anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <input
                type="date"
                value={selectedDay}
                onChange={(e) => e.target.value && setSelectedDay(e.target.value)}
                className="bg-transparent text-xs font-['IBM_Plex_Mono'] font-bold text-[#111827] px-1 focus:outline-none cursor-pointer"
              />
              <button
                type="button"
                onClick={() => shiftDay(1)}
                className="p-1 hover:bg-slate-200 rounded-lg text-slate-600 cursor-pointer"
                title="Próximo dia"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 2. Multi-Filter Bar: Modalidade + Treinado x Não Realizado */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        {/* Modality Filter Pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-400 uppercase mr-1">
            {t('dashboard.modalityLabel')}
          </span>
          {MODALITY_FILTER_OPTIONS.map((m) => {
            const active = filterModality === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setFilterModality(m.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-['IBM_Plex_Mono'] font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  active
                    ? 'bg-[#111827] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: active ? '#F97316' : m.color }} />
                {t(`dashboard.modalities.${m.id}`)}
              </button>
            );
          })}
        </div>

        {/* Status Filter Pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-400 uppercase mr-1">
            {t('dashboard.statusLabel')}
          </span>
          {STATUS_FILTER_OPTIONS.map((st) => {
            const active = filterStatus === st.id;
            const count =
              st.id === 'ALL'
                ? statusCounts.all
                : st.id === 'TRAINED'
                  ? statusCounts.trained
                  : st.id === 'MISSED'
                    ? statusCounts.missed
                    : statusCounts.planned;

            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setFilterStatus(st.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-['IBM_Plex_Mono'] font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  active
                    ? 'bg-[#F97316] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <span>{t(`dashboard.statuses.${st.id}`)}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    active ? 'bg-white/20 text-white' : 'bg-white text-slate-700'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}

          {(filterModality !== 'TODOS' || filterStatus !== 'ALL') && (
            <button
              type="button"
              onClick={clearFilters}
              className="p-1.5 text-slate-400 hover:text-[#EA580C] rounded-lg transition cursor-pointer"
              title="Limpar filtros"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 3. Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Card 1: Treinado x Não Realizado */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase">
            <span>ADESÃO / TREINOS</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-2xl sm:text-3xl font-black font-['Outfit'] text-[#111827]">
              {kpis.trainedTotal}
              <span className="text-sm font-bold text-slate-400"> / {kpis.total}</span>
            </div>
            <span className="text-xs font-['IBM_Plex_Mono'] font-extrabold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
              {kpis.adherencePct}%
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-[#10B981] rounded-full transition-all duration-300" style={{ width: `${Math.min(100, kpis.adherencePct)}%` }} />
          </div>
          <div className="text-[10px] font-['IBM_Plex_Mono'] text-slate-500 flex items-center justify-between">
            <span>{kpis.missedCount} não realizado(s)</span>
            {kpis.overAlertCount > 0 && <span className="text-[#EA580C] font-bold">{kpis.overAlertCount} alerta(s)</span>}
          </div>
        </div>

        {/* Card 2: Volume Total (km) */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase">
            <span>DISTÂNCIA REALIZADA</span>
            <Route className="w-4 h-4 text-[#06B6D4]" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-black font-['Outfit'] text-[#111827]">
              {formatKm(kpis.actualKm)}
            </span>
            <span className="text-xs font-['IBM_Plex_Mono'] font-bold text-slate-400">
              / {formatKm(kpis.plannedKm)} km
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#06B6D4] rounded-full transition-all duration-300"
              style={{ width: `${kpis.plannedKm > 0 ? Math.min(100, (kpis.actualKm / kpis.plannedKm) * 100) : 0}%` }}
            />
          </div>
          <div className="text-[10px] font-['IBM_Plex_Mono'] text-slate-500">
            Planejado: <strong className="text-slate-700">{formatKm(kpis.plannedKm)} km</strong>
          </div>
        </div>

        {/* Card 3: Tempo Total */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase">
            <span>TEMPO TREINADO</span>
            <Clock className="w-4 h-4 text-[#F97316]" />
          </div>
          <div className="text-2xl sm:text-3xl font-black font-['Outfit'] text-[#111827]">
            {formatMinutesToHours(kpis.actualMin)}
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#F97316] rounded-full transition-all duration-300"
              style={{ width: `${kpis.plannedMin > 0 ? Math.min(100, (kpis.actualMin / kpis.plannedMin) * 100) : 0}%` }}
            />
          </div>
          <div className="text-[10px] font-['IBM_Plex_Mono'] text-slate-500">
            Meta: <strong className="text-slate-700">{formatMinutesToHours(kpis.plannedMin)}</strong>
          </div>
        </div>

        {/* Card 4: Carga TSS & FC Média */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase">
            <span>CARGA TSS & FC MÉDIA</span>
            <Flame className="w-4 h-4 text-[#F43F5E]" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-2xl sm:text-3xl font-black font-['Outfit'] text-[#111827]">
              {kpis.actualTss}
              <span className="text-xs font-bold text-slate-400"> / {kpis.plannedTss} pts</span>
            </div>
            {kpis.avgHr && (
              <span className="inline-flex items-center gap-1 text-[11px] font-['IBM_Plex_Mono'] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full">
                <HeartPulse className="w-3 h-3" />
                {kpis.avgHr} bpm
              </span>
            )}
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#F43F5E] rounded-full transition-all duration-300"
              style={{ width: `${kpis.plannedTss > 0 ? Math.min(100, (kpis.actualTss / kpis.plannedTss) * 100) : 0}%` }}
            />
          </div>
          <div className="text-[10px] font-['IBM_Plex_Mono'] text-slate-500">
            Estresse fisiológico acumulado
          </div>
        </div>
      </div>

      {/* 3b. Monitor de Carga Aguda vs Crônica (ACWR / ATL / CTL / TSB) */}
      {loadMetrics && (
        <div className="bg-white px-4 py-3 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#F97316]" />
            <span className="text-xs font-['IBM_Plex_Mono'] font-bold uppercase tracking-wider text-slate-700">
              Monitor de Carga &amp; Risco (EWMA Real)
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:gap-5 text-xs font-['IBM_Plex_Mono']">
            <div>
              <span className="text-slate-400">ATL (7d): </span>
              <strong className="text-[#111827]">{loadMetrics.fatigueAtl ?? 0}</strong>
            </div>
            <div>
              <span className="text-slate-400">CTL (28d): </span>
              <strong className="text-[#111827]">{loadMetrics.fitnessCtl ?? 0}</strong>
            </div>
            <div>
              <span className="text-slate-400">TSB: </span>
              <strong className={(loadMetrics.formTsb ?? 0) < -15 ? 'text-rose-600' : ((loadMetrics.formTsb ?? 0) >= 0 ? 'text-emerald-700' : 'text-amber-700')}>
                {(loadMetrics.formTsb ?? 0) >= 0 ? `+${loadMetrics.formTsb ?? 0}` : loadMetrics.formTsb}
              </strong>
            </div>
            {(() => {
              const st = loadMetrics.acwrStatus || 'NO_DATA';
              const ratio = Number(loadMetrics.acwrRatio ?? 0).toFixed(2);
              const cls = st === 'OPTIMAL'
                ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                : st === 'WARNING'
                  ? 'bg-amber-100 text-amber-800 border-amber-200'
                  : st === 'HIGH_RISK'
                    ? 'bg-rose-100 text-rose-800 border-rose-200'
                    : st === 'UNDERTRAINING'
                      ? 'bg-sky-100 text-sky-800 border-sky-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200';
              const lbl = st === 'OPTIMAL'
                ? 'Zona Ótima (0.8–1.3)'
                : st === 'WARNING'
                  ? 'Atenção (1.3–1.5)'
                  : st === 'HIGH_RISK'
                    ? 'Risco Alto (>1.5)'
                    : st === 'UNDERTRAINING'
                      ? 'Carga Baixa (<0.8)'
                      : 'Sem histórico 28d';
              return (
                <span className={`px-2.5 py-1 rounded-full border font-bold text-[11px] ${cls}`}>
                  ACWR {ratio} • {lbl}
                </span>
              );
            })()}
          </div>
        </div>
      )}

      {/* 4. Main Charts Grid: Evolution Line/Area + Donut Pie Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Evolution Chart (Cols 1-8) */}
        <div className="lg:col-span-8 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-400 uppercase tracking-wider">
                EVOLUÇÃO TEMPORAL
              </span>
              <h2 className="text-lg font-bold font-['Outfit'] text-[#111827] flex items-center gap-2">
                Planejado vs Realizado ao Longo do Período
              </h2>
            </div>

            <div className="flex bg-slate-100 p-1 rounded-xl font-['IBM_Plex_Mono'] text-[11px] font-bold self-start">
              {[
                { id: 'distance', label: 'Distância' },
                { id: 'duration', label: 'Duração' },
                { id: 'tss', label: 'Carga TSS' },
                { id: 'adherence', label: 'Adesão %' }
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setEvolutionMetric(m.id)}
                  className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                    evolutionMetric === m.id
                      ? 'bg-[#111827] text-[#F97316] shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-5 text-[11px] font-['IBM_Plex_Mono'] text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-[#F97316] inline-block" />
              <strong className="text-[#111827]">Realizado</strong>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 border-t-2 border-dashed border-slate-400 inline-block" />
              Planejado
            </span>
          </div>

          <EvolutionChart
            series={evolutionSeries}
            metricKey={evolutionMetric}
            unitLabel={evolutionUnit}
          />
        </div>

        {/* Right: Pie / Donut Chart (Cols 9-12) */}
        <div className="lg:col-span-4 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-400 uppercase">
                PROPORÇÃO
              </span>
              <h2 className="text-base font-bold font-['Outfit'] text-[#111827]">
                {donutMode === 'status' ? 'Treinado x Não Realizado' : 'Por Modalidade'}
              </h2>
            </div>

            <div className="flex bg-slate-100 p-0.5 rounded-lg font-['IBM_Plex_Mono'] text-[10px] font-bold">
              <button
                type="button"
                onClick={() => { setDonutMode('status'); setHoveredDonutIdx(null); }}
                className={`px-2 py-1 rounded-md transition cursor-pointer ${
                  donutMode === 'status' ? 'bg-[#111827] text-white' : 'text-slate-600'
                }`}
              >
                Status
              </button>
              <button
                type="button"
                onClick={() => { setDonutMode('modality'); setHoveredDonutIdx(null); }}
                className={`px-2 py-1 rounded-md transition cursor-pointer ${
                  donutMode === 'modality' ? 'bg-[#111827] text-white' : 'text-slate-600'
                }`}
              >
                Esporte
              </button>
            </div>
          </div>

          <DonutChart
            segments={donutSegments}
            centerTop={donutMode === 'status' ? `${kpis.adherencePct}%` : `${kpis.total}`}
            centerBottom={donutMode === 'status' ? 'Adesão' : 'Sessões'}
            hoveredIdx={hoveredDonutIdx}
            onHover={setHoveredDonutIdx}
          />

          <div className="space-y-1.5 font-['IBM_Plex_Mono'] text-xs pt-2 border-t border-slate-100">
            {donutSegments.map((seg, idx) => {
              const total = donutSegments.reduce((s, x) => s + x.value, 0) || 1;
              const pct = Math.round((seg.value / total) * 100);
              return (
                <div
                  key={seg.id}
                  onMouseEnter={() => setHoveredDonutIdx(idx)}
                  onMouseLeave={() => setHoveredDonutIdx(null)}
                  className={`flex items-center justify-between px-2 py-1 rounded-lg transition cursor-pointer ${
                    hoveredDonutIdx === idx ? 'bg-slate-100' : ''
                  }`}
                >
                  <span className="flex items-center gap-2 text-slate-700 font-semibold">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                    {seg.label}
                  </span>
                  <span className="text-slate-900 font-bold">
                    {seg.value} <span className="text-slate-400 font-normal">({pct}%)</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 5. Bottom Grid: Grouped Bar Chart by Modality + Recent Filtered Workouts Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Grouped Bar Chart (Cols 1-5) */}
        <div className="lg:col-span-5 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-400 uppercase">
                COMPARATIVO POR MODALIDADE
              </span>
              <h2 className="text-base font-bold font-['Outfit'] text-[#111827]">
                Planejado vs Realizado
              </h2>
            </div>

            <div className="flex bg-slate-100 p-0.5 rounded-lg font-['IBM_Plex_Mono'] text-[10px] font-bold">
              {[
                { id: 'distance', label: 'km' },
                { id: 'duration', label: 'min' },
                { id: 'count', label: 'qtd' }
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setBarMetric(m.id)}
                  className={`px-2 py-1 rounded-md transition cursor-pointer ${
                    barMetric === m.id ? 'bg-[#111827] text-[#F97316]' : 'text-slate-600'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {modalityBars.length === 0 ? (
            <div className="py-12 text-center text-slate-400 font-['IBM_Plex_Mono'] text-xs">
              Sem sessões para comparar no período.
            </div>
          ) : (
            <div className="space-y-4">
              {modalityBars.map((g) => {
                const planVal = barMetric === 'distance' ? g.plannedDist : barMetric === 'duration' ? g.plannedMin : g.plannedCount;
                const actVal = barMetric === 'distance' ? g.actualDist : barMetric === 'duration' ? g.actualMin : g.trainedCount;
                const planPct = Math.min(100, (planVal / maxBarValue) * 100);
                const actPct = Math.min(100, (actVal / maxBarValue) * 100);
                const unit = barMetric === 'distance' ? 'km' : barMetric === 'duration' ? 'm' : 'x';

                return (
                  <div key={g.id} className="space-y-1.5 font-['IBM_Plex_Mono'] text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#111827] flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: g.color }} />
                        {g.label}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        <strong className="text-[#111827]">{formatKm(actVal)}{unit}</strong> / {formatKm(planVal)}{unit}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[9px] text-slate-400 w-9 uppercase">Plan</span>
                        <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-slate-300 rounded-full transition-all duration-300" style={{ width: `${planPct}%` }} />
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[9px] text-[#F97316] font-bold w-9 uppercase">Real</span>
                        <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${actPct}%`, backgroundColor: g.color }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Filtered Workouts List (Cols 6-12) */}
        <div className="lg:col-span-7 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-400 uppercase">
                DETALHAMENTO DO FILTRO
              </span>
              <h2 className="text-base font-bold font-['Outfit'] text-[#111827]">
                Sessões no Período ({filteredWorkouts.length})
              </h2>
            </div>
            <span className="text-[10px] font-['IBM_Plex_Mono'] text-slate-400 hidden sm:inline">
              Clique para abrir detalhes
            </span>
          </div>

          {filteredWorkouts.length === 0 ? (
            <div className="py-12 text-center text-slate-400 font-['IBM_Plex_Mono'] text-xs">
              Nenhuma sessão encontrada com os filtros atuais.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[340px] overflow-y-auto pr-1">
              {filteredWorkouts.slice(0, 30).map((w) => {
                const schema = getModalitySchema(w.modality);
                const st = w._cls.state;
                const pill =
                  st === 'COMPLETED'
                    ? { text: 'CUMPRIDO', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
                    : st === 'PARTIAL'
                      ? { text: 'PARCIAL', cls: 'bg-amber-50 text-amber-700 border-amber-200' }
                      : st === 'OVER_ALERT'
                        ? { text: 'ALERTA +20%', cls: 'bg-orange-50 text-[#EA580C] border-orange-300' }
                        : st === 'MISSED'
                          ? { text: 'NÃO REALIZADO', cls: 'bg-rose-50 text-rose-700 border-rose-200' }
                          : { text: 'PLANEJADO', cls: 'bg-slate-100 text-slate-600 border-slate-200' };

                return (
                  <div
                    key={w.id}
                    onClick={() => onSelectWorkout?.(w)}
                    className="py-2.5 px-2 flex items-center justify-between gap-3 hover:bg-slate-50 rounded-xl transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-9 h-9 rounded-xl ${schema.categoryMeta.accentBg} border ${schema.categoryMeta.accentBorder} flex items-center justify-center shrink-0`}>
                        <GoogleIcon name={schema.modality.icon} className={`w-5 h-5 ${schema.categoryMeta.accentText}`} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold font-['Outfit'] text-[#111827] truncate">
                          {w.title}
                        </div>
                        <div className="text-[11px] font-['IBM_Plex_Mono'] text-slate-500 flex items-center gap-2 flex-wrap">
                          <span>{formatDateBr(w.date)}</span>
                          <span>•</span>
                          <span>{schema.modality.label}</span>
                          {w.actualDistanceKm != null || w.plannedDistanceKm != null ? (
                            <>
                              <span>•</span>
                              <span>
                                <strong className="text-[#111827]">{w.actualDistanceKm ?? 0}</strong> / {w.plannedDistanceKm ?? 0} km
                              </span>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-[9px] font-['IBM_Plex_Mono'] font-extrabold px-2 py-0.5 rounded-full border whitespace-nowrap ${pill.cls}`}>
                        {pill.text}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
