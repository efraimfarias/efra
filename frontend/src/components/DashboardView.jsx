import React, { useState, useEffect, useMemo, useRef } from 'react';
import * as echarts from 'echarts/core';
import { LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import {
  Activity,
  BarChart2,
  Calendar,
  Check,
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
import LoadMetricsInfoButton from './LoadMetricsInfoButton';
import { getModalityLabel, getModalitySchema, matchesModalityFilter } from '../schemas/modalitySchema';
import { useI18n } from '../i18n/I18nContext';
import { useTheme } from '../theme/ThemeContext';

echarts.use([LineChart, GridComponent, TooltipComponent, CanvasRenderer]);

const escapeTooltipHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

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
function DonutChart({ segments, centerTop, centerBottom, hoveredIdx, onHover, emptyLabel = 'Sem dados no filtro', isDark = false }) {
  const total = segments.reduce((acc, s) => acc + s.value, 0);
  const size = 190;
  const strokeWidth = 26;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  if (total <= 0) {
    return (
      <div className="h-[190px] flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 font-sans text-xs">
        <GoogleIcon name="pie_chart" className="w-8 h-8 mb-1 opacity-40" />
        <span>{emptyLabel}</span>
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
          stroke={isDark ? '#1E293B' : '#F1F5F9'}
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
              onClick={() => onHover(isHovered ? null : idx)}
            />
          );
        })}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-4">
        <span className="text-2xl font-bold font-sans tabular-nums text-[#111827] dark:text-white leading-none">
          {hoveredIdx !== null && segments[hoveredIdx]
            ? `${Math.round((segments[hoveredIdx].value / total) * 100)}%`
            : centerTop}
        </span>
        <span className="text-[11px] font-sans font-semibold text-slate-500 dark:text-slate-400 uppercase mt-1 truncate max-w-[110px]">
          {hoveredIdx !== null && segments[hoveredIdx]
            ? segments[hoveredIdx].label
            : centerBottom}
        </span>
      </div>
    </div>
  );
}

// Interactive ECharts Evolution Chart (crisp pixel typography & touch tooltips on mobile)
function EvolutionChart({ series, metricKey, unitLabel, L = (p) => p, isDark = false }) {
  const chartHostRef = useRef(null);
  const chartInstanceRef = useRef(null);

  useEffect(() => {
    const el = chartHostRef.current;
    if (!el || !series || series.length === 0) {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.dispose();
        chartInstanceRef.current = null;
      }
      return undefined;
    }

    const chart = chartInstanceRef.current || echarts.init(el, null, { renderer: 'canvas' });
    chartInstanceRef.current = chart;

    const plannedKey = `planned_${metricKey}`;
    const actualKey = `actual_${metricKey}`;
    const plannedValues = series.map((pt) => Math.round(Number(pt[plannedKey] || 0) * 10) / 10);
    const actualValues = series.map((pt) => Math.round(Number(pt[actualKey] || 0) * 10) / 10);

    chart.setOption({
      animationDuration: 450,
      grid: {
        left: 8,
        right: 12,
        top: 14,
        bottom: 6,
        containLabel: true
      },
      tooltip: {
        trigger: 'axis',
        confine: true,
        backgroundColor: '#111827',
        borderColor: '#334155',
        borderWidth: 1,
        padding: [8, 12],
        textStyle: {
          color: '#F8FAFC',
          fontSize: 12,
          fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif'
        },
        axisPointer: {
          type: 'line',
          lineStyle: {
            color: '#F97316',
            type: 'dashed',
            width: 1.5
          }
        },
        formatter: (params) => {
          const first = Array.isArray(params) ? params[0] : params;
          const idx = first?.dataIndex ?? 0;
          const pt = series[idx];
          if (!pt) return '';
          const title = escapeTooltipHtml(pt.fullLabel || pt.label);
          const actual = actualValues[idx];
          const planned = plannedValues[idx];
          const unit = escapeTooltipHtml(unitLabel);
          const count = Number(pt.count || 0);
          return `
            <div style="min-width:140px;">
              <div style="font-weight:700;color:#FB923C;margin-bottom:4px;">${title}</div>
              <div style="display:flex;justify-content:space-between;gap:12px;">
                <span style="color:#CBD5E1;">${escapeTooltipHtml(L('Realizado', 'Actual', 'Realizado'))}</span>
                <strong style="color:#34D399;">${actual} ${unit}</strong>
              </div>
              <div style="display:flex;justify-content:space-between;gap:12px;">
                <span style="color:#CBD5E1;">${escapeTooltipHtml(L('Planejado', 'Planned', 'Planificado'))}</span>
                <strong>${planned} ${unit}</strong>
              </div>
              <div style="margin-top:4px;padding-top:4px;border-top:1px solid #1E293B;font-size:11px;color:#94A3B8;">
                ${count} ${escapeTooltipHtml(count === 1 ? L('sessão', 'session', 'sesión') : L('sessões', 'sessions', 'sesiones'))}
              </div>
            </div>
          `;
        }
      },
      xAxis: {
        type: 'category',
        boundaryGap: series.length <= 2,
        data: series.map((pt) => pt.label),
        axisLine: { lineStyle: { color: isDark ? '#334155' : '#E2E8F0' } },
        axisTick: { show: false },
        axisLabel: {
          color: isDark ? '#94A3B8' : '#64748B',
          fontSize: 11,
          fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
          hideOverlap: true,
          margin: 10
        }
      },
      yAxis: {
        type: 'value',
        splitNumber: 4,
        max: metricKey === 'adherence' ? 100 : undefined,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: isDark ? '#94A3B8' : '#64748B',
          fontSize: 11,
          fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
          formatter: metricKey === 'adherence' ? '{value}%' : undefined
        },
        splitLine: {
          lineStyle: { color: isDark ? '#1E293B' : '#E2E8F0', type: 'dashed' }
        }
      },
      series: [
        {
          name: L('Planejado', 'Planned', 'Planificado'),
          type: 'line',
          data: plannedValues,
          smooth: 0.25,
          symbol: 'circle',
          symbolSize: 5,
          itemStyle: { color: '#94A3B8' },
          lineStyle: {
            color: '#94A3B8',
            width: 2,
            type: 'dashed'
          }
        },
        {
          name: L('Realizado', 'Actual', 'Realizado'),
          type: 'line',
          data: actualValues,
          smooth: 0.25,
          symbol: 'circle',
          symbolSize: 7,
          itemStyle: {
            color: '#F97316',
            borderColor: isDark ? '#111827' : '#FFFFFF',
            borderWidth: 1.5
          },
          lineStyle: {
            color: '#F97316',
            width: 2.8
          },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(249, 115, 22, 0.28)' },
              { offset: 1, color: 'rgba(249, 115, 22, 0.02)' }
            ])
          }
        }
      ]
    }, true);

    const observer = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => chart.resize())
      : null;
    observer?.observe(el);

    return () => {
      observer?.disconnect();
    };
  }, [series, metricKey, unitLabel, L, isDark]);

  useEffect(() => {
    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.dispose();
        chartInstanceRef.current = null;
      }
    };
  }, []);

  if (!series || series.length === 0) {
    return (
      <div className="h-[220px] sm:h-[250px] flex flex-col items-center justify-center text-slate-400 font-sans text-xs">
        <TrendingUp className="w-8 h-8 mb-1 opacity-40" />
        <span>{L('Nenhum treino encontrado para gerar evolução', 'No workouts found to chart progress', 'No se encontraron sesiones para generar evolución')}</span>
      </div>
    );
  }

  return (
    <div
      ref={chartHostRef}
      className="w-full h-[230px] sm:h-[260px] select-none"
      style={{ WebkitTapHighlightColor: 'transparent' }}
    />
  );
}

export default function DashboardView({ athleteId = 1, refreshTrigger = 0, onSelectWorkout }) {
  const { t, L, lang, monthsFull, monthsShort } = useI18n();
  const { isDark } = useTheme();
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
  const [mobileFilterOpen, setMobileFilterOpen] = useState(null); // null | 'modality' | 'status'
  const mobileFilterRef = useRef(null);

  useEffect(() => {
    if (!mobileFilterOpen) return undefined;
    const handleOutside = (e) => {
      if (mobileFilterRef.current && !mobileFilterRef.current.contains(e.target)) {
        setMobileFilterOpen(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [mobileFilterOpen]);

  // Interactive chart toggles
  const [evolutionMetric, setEvolutionMetric] = useState('distance'); // 'distance' | 'duration' | 'tss' | 'adherence'
  const [donutMode, setDonutMode] = useState('status'); // 'status' | 'modality'
  const [hoveredDonutIdx, setHoveredDonutIdx] = useState(null);
  const [barMetric, setBarMetric] = useState('distance'); // 'distance' | 'duration' | 'count'
  const [showAllSessions, setShowAllSessions] = useState(false);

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
      dueSessions,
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
        { id: 'COMPLETED', label: L('Cumprido', 'Completed', 'Completado'), value: kpis.completedCount, color: '#10B981' },
        { id: 'PARTIAL', label: L('Parcial', 'Partial', 'Parcial'), value: kpis.partialCount, color: '#F59E0B' },
        { id: 'OVER_ALERT', label: L('Alerta (+20%)', 'Alert (+20%)', 'Alerta (+20%)'), value: kpis.overAlertCount, color: '#EA580C' },
        { id: 'MISSED', label: L('Não Realizado', 'Missed', 'No realizado'), value: kpis.missedCount, color: '#EF4444' },
        { id: 'PLANNED', label: L('Planejado', 'Planned', 'Planificado'), value: kpis.futureCount, color: '#94A3B8' }
      ].filter(s => s.value > 0);
    }

    const modGroups = [
      { id: 'RUN_WALK', label: L('Corrida', 'Running', 'Carrera'), color: '#F43F5E', value: 0 },
      { id: 'CYCLING', label: L('Ciclismo', 'Cycling', 'Ciclismo'), color: '#10B981', value: 0 },
      { id: 'SWIMMING', label: L('Natação', 'Swimming', 'Natación'), color: '#06B6D4', value: 0 },
      { id: 'GYM_STRENGTH', label: L('Força', 'Strength', 'Fuerza'), color: '#F59E0B', value: 0 },
      { id: 'MULTISPORT', label: L('Multiesporte', 'Multisport', 'Multideporte'), color: '#F97316', value: 0 }
    ];
    for (const w of filteredWorkouts) {
      const schemaId = getModalitySchema(w.modality).id;
      const target = modGroups.find(g => g.id === schemaId);
      if (target) target.value += 1;
    }
    return modGroups.filter(g => g.value > 0);
  }, [donutMode, kpis, filteredWorkouts, L]);

  // Grouped Bar Data by Modality Group
  const modalityBars = useMemo(() => {
    const groups = [
      { id: 'RUN_WALK', label: L('Corrida', 'Running', 'Carrera'), color: '#F43F5E', plannedDist: 0, actualDist: 0, plannedMin: 0, actualMin: 0, plannedCount: 0, trainedCount: 0 },
      { id: 'CYCLING', label: L('Ciclismo', 'Cycling', 'Ciclismo'), color: '#10B981', plannedDist: 0, actualDist: 0, plannedMin: 0, actualMin: 0, plannedCount: 0, trainedCount: 0 },
      { id: 'SWIMMING', label: L('Natação', 'Swimming', 'Natación'), color: '#06B6D4', plannedDist: 0, actualDist: 0, plannedMin: 0, actualMin: 0, plannedCount: 0, trainedCount: 0 },
      { id: 'GYM_STRENGTH', label: L('Força', 'Strength', 'Fuerza'), color: '#F59E0B', plannedDist: 0, actualDist: 0, plannedMin: 0, actualMin: 0, plannedCount: 0, trainedCount: 0 },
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
  }, [filteredWorkouts, L]);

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
        label = `${monthsShort[m - 1]}/${String(y).slice(2)}`;
        fullLabel = `${monthsFull[m - 1]} ${y}`;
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
  }, [filteredWorkouts, periodMode, monthsShort, monthsFull]);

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
      <div className="p-10 text-center text-slate-500 dark:text-slate-400 font-sans text-sm">
        {L('⟳ Carregando indicadores e gráficos de performance...', '⟳ Loading performance metrics and charts...', '⟳ Cargando indicadores y gráficos de rendimiento...')}
      </div>
    );
  }

  const evolutionUnit =
    evolutionMetric === 'distance' ? 'km' : evolutionMetric === 'duration' ? 'min' : evolutionMetric === 'tss' ? 'TSS' : '%';

  return (
    <div className="max-w-[1720px] mx-auto px-3 sm:px-6 py-3 sm:py-5 space-y-3.5 sm:space-y-5 font-sans">
      {/* 1. Header Banner & Period Switcher */}
      <div className="bg-white dark:bg-[#111827] p-3.5 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3 lg:gap-4">
        <div className="hidden md:flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#111827] dark:bg-[#1E293B] border-2 border-[#F97316] flex items-center justify-center text-[#F97316] shrink-0">
            <BarChart2 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold font-['Outfit'] text-[#111827] dark:text-white">
                {t('dashboard.title')}
              </h1>
              <span className="bg-[#F97316] text-white text-[11px] font-sans tabular-nums font-semibold px-2.5 py-0.5 rounded-md">
                {periodRange.label}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-sans mt-0.5">
              {t('dashboard.subtitle')}
            </p>
          </div>
        </div>

        {/* Period Granularity & Date Picker (Full-width touch friendly on mobile) */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full lg:w-auto">
          <div
            className="grid grid-cols-4 sm:flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl font-sans text-xs font-semibold select-none"
            style={{ WebkitTapHighlightColor: 'transparent' }}
          >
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
                className={`px-3 py-2 sm:py-1.5 rounded-lg transition cursor-pointer text-center ${
                  periodMode === p.id
                    ? 'bg-[#111827] dark:bg-[#F97316] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {periodMode === 'month' && (
            <div className="flex items-center justify-between sm:justify-start gap-1 bg-slate-50 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 px-2 py-1 rounded-xl min-h-[42px] sm:min-h-0">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="p-2 sm:p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300 cursor-pointer"
                title={L('Mês anterior', 'Previous month', 'Mes anterior')}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
                className="bg-transparent text-base sm:text-xs font-sans tabular-nums font-semibold text-[#111827] dark:text-white px-1 focus:outline-none cursor-pointer text-center"
              />
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="p-2 sm:p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300 cursor-pointer"
                title={L('Próximo mês', 'Next month', 'Mes siguiente')}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {periodMode === 'week' && (
            <div className="flex items-center justify-between sm:justify-start gap-1 bg-slate-50 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 px-2 py-1 rounded-xl min-h-[42px] sm:min-h-0">
              <button
                type="button"
                onClick={() => setWeekMonday(prev => addDays(prev, -7))}
                className="p-2 sm:p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300 cursor-pointer"
                title={L('Semana anterior', 'Previous week', 'Semana anterior')}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm sm:text-xs font-sans tabular-nums font-semibold text-[#111827] dark:text-white px-2 whitespace-nowrap">
                {periodRange.label}
              </span>
              <button
                type="button"
                onClick={() => setWeekMonday(prev => addDays(prev, 7))}
                className="p-2 sm:p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300 cursor-pointer"
                title={L('Próxima semana', 'Next week', 'Próxima semana')}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {periodMode === 'day' && (
            <div className="flex items-center justify-between sm:justify-start gap-1 bg-slate-50 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 px-2 py-1 rounded-xl min-h-[42px] sm:min-h-0">
              <button
                type="button"
                onClick={() => shiftDay(-1)}
                className="p-2 sm:p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300 cursor-pointer"
                title={L('Dia anterior', 'Previous day', 'Día anterior')}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <input
                type="date"
                value={selectedDay}
                onChange={(e) => e.target.value && setSelectedDay(e.target.value)}
                className="bg-transparent text-base sm:text-xs font-sans tabular-nums font-semibold text-[#111827] dark:text-white px-1 focus:outline-none cursor-pointer text-center"
              />
              <button
                type="button"
                onClick={() => shiftDay(1)}
                className="p-2 sm:p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300 cursor-pointer"
                title={L('Próximo dia', 'Next day', 'Día siguiente')}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {periodMode === 'all' && (
            <div className="md:hidden text-center text-xs font-semibold text-slate-500 dark:text-slate-400 py-1">
              {periodRange.label}
            </div>
          )}
        </div>
      </div>

      {/* 2. Multi-Filter Bar: sleek 2-pill picker on mobile, inline pills on desktop */}
      <div
        className="bg-white dark:bg-[#111827] p-2.5 sm:p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs select-none"
        style={{ WebkitTapHighlightColor: 'transparent' }}
      >
        {/* Mobile (< md): clean 2-button picker with popover menu (zero horizontal scrollbars) */}
        <div ref={mobileFilterRef} className="md:hidden relative">
          {(() => {
            const activeModObj = MODALITY_FILTER_OPTIONS.find((m) => m.id === filterModality) || MODALITY_FILTER_OPTIONS[0];
            const activeStatusObj = STATUS_FILTER_OPTIONS.find((st) => st.id === filterStatus) || STATUS_FILTER_OPTIONS[0];
            const activeStatusCount =
              filterStatus === 'ALL'
                ? statusCounts.all
                : filterStatus === 'TRAINED'
                  ? statusCounts.trained
                  : filterStatus === 'MISSED'
                    ? statusCounts.missed
                    : statusCounts.planned;
            const hasActiveFilter = filterModality !== 'TODOS' || filterStatus !== 'ALL';

            return (
              <>
                <div className={`grid ${hasActiveFilter ? 'grid-cols-[1fr_1fr_auto]' : 'grid-cols-2'} gap-2 items-center`}>
                  <button
                    type="button"
                    onClick={() => setMobileFilterOpen((prev) => (prev === 'modality' ? null : 'modality'))}
                    aria-expanded={mobileFilterOpen === 'modality'}
                    className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-left flex items-center justify-between gap-1.5 transition cursor-pointer ${
                      filterModality !== 'TODOS'
                        ? 'bg-[#111827] dark:bg-[#F97316] border-[#111827] dark:border-[#F97316] text-white shadow-2xs'
                        : 'bg-slate-50 dark:bg-[#1E293B] border-slate-200/90 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: filterModality !== 'TODOS' ? '#FFFFFF' : activeModObj.color }}
                      />
                      <span className="text-xs font-sans font-semibold truncate">
                        {t(`dashboard.modalities.${activeModObj.id}`)}
                      </span>
                    </div>
                    <GoogleIcon
                      name="expand_more"
                      className={`w-4 h-4 shrink-0 transition-transform ${
                        mobileFilterOpen === 'modality' ? 'rotate-180' : ''
                      } ${filterModality !== 'TODOS' ? 'text-slate-200' : 'text-slate-400'}`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => setMobileFilterOpen((prev) => (prev === 'status' ? null : 'status'))}
                    aria-expanded={mobileFilterOpen === 'status'}
                    className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-left flex items-center justify-between gap-1.5 transition cursor-pointer ${
                      filterStatus !== 'ALL'
                        ? 'bg-orange-50 dark:bg-orange-500/20 border-orange-300 dark:border-orange-500/50 text-[#EA580C] dark:text-orange-300 shadow-2xs'
                        : 'bg-slate-50 dark:bg-[#1E293B] border-slate-200/90 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-sans font-semibold truncate">
                        {t(`dashboard.statuses.${activeStatusObj.id}`)}
                      </span>
                      <span
                        className={`text-[11px] font-sans font-semibold tabular-nums px-1.5 py-0.2 rounded-full shrink-0 ${
                          filterStatus !== 'ALL'
                            ? 'bg-orange-100 dark:bg-orange-500/30 text-[#EA580C] dark:text-orange-200'
                            : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {activeStatusCount}
                      </span>
                    </div>
                    <GoogleIcon
                      name="expand_more"
                      className={`w-4 h-4 shrink-0 transition-transform ${
                        mobileFilterOpen === 'status' ? 'rotate-180' : ''
                      } ${filterStatus !== 'ALL' ? 'text-[#EA580C]' : 'text-slate-400'}`}
                    />
                  </button>

                  {hasActiveFilter && (
                    <button
                      type="button"
                      onClick={() => {
                        clearFilters();
                        setMobileFilterOpen(null);
                      }}
                      className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 hover:text-[#EA580C] flex items-center justify-center transition shrink-0 cursor-pointer"
                      aria-label={L('Limpar filtros', 'Clear filters', 'Limpiar filtros')}
                      title={L('Limpar filtros', 'Clear filters', 'Limpiar filtros')}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {mobileFilterOpen === 'modality' && (
                  <div className="mt-2 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-2xl shadow-lg p-1.5 space-y-0.5 animate-fade-in">
                    <div className="px-2.5 py-1 text-[10px] font-sans font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {t('dashboard.modalityLabel')}
                    </div>
                    {MODALITY_FILTER_OPTIONS.map((m) => {
                      const active = filterModality === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setFilterModality(m.id);
                            setMobileFilterOpen(null);
                          }}
                          className={`w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-sans flex items-center justify-between gap-2 transition cursor-pointer ${
                            active
                              ? 'bg-[#111827] dark:bg-[#F97316] text-white font-semibold'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: active ? '#FFFFFF' : m.color }} />
                            <span>{t(`dashboard.modalities.${m.id}`)}</span>
                          </span>
                          {active && <Check className="w-4 h-4 text-white shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}

                {mobileFilterOpen === 'status' && (
                  <div className="mt-2 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-2xl shadow-lg p-1.5 space-y-0.5 animate-fade-in">
                    <div className="px-2.5 py-1 text-[10px] font-sans font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {t('dashboard.statusLabel')}
                    </div>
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
                          onClick={() => {
                            setFilterStatus(st.id);
                            setMobileFilterOpen(null);
                          }}
                          className={`w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-sans tabular-nums flex items-center justify-between gap-2 transition cursor-pointer ${
                            active
                              ? 'bg-orange-50 dark:bg-orange-500/20 text-[#EA580C] dark:text-orange-300 font-semibold'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <span>{t(`dashboard.statuses.${st.id}`)}</span>
                            <span className={`text-[11px] px-1.5 py-0.5 rounded-full ${active ? 'bg-orange-100 dark:bg-orange-500/30 text-[#EA580C] dark:text-orange-200' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
                              {count}
                            </span>
                          </span>
                          {active && <Check className="w-4 h-4 text-[#EA580C] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            );
          })()}
        </div>

        {/* Desktop (>= md): full horizontal pills */}
        <div className="hidden md:flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          {/* Modality Filter Pills */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-sans font-semibold text-slate-400 dark:text-slate-500 mr-0.5 shrink-0">
              {t('dashboard.modalityLabel')}
            </span>
            {MODALITY_FILTER_OPTIONS.map((m) => {
              const active = filterModality === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setFilterModality(m.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-sans font-semibold whitespace-nowrap transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#111827] dark:bg-[#F97316] text-white shadow-2xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: active ? '#FFFFFF' : m.color }} />
                  {t(`dashboard.modalities.${m.id}`)}
                </button>
              );
            })}
          </div>

          {/* Status Filter Pills */}
          <div className="flex items-center gap-1.5 flex-wrap pt-2 xl:pt-0 border-t xl:border-t-0 border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-sans font-semibold text-slate-400 dark:text-slate-500 mr-0.5 shrink-0">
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
                  className={`px-3 py-1.5 rounded-full text-xs font-sans tabular-nums font-semibold whitespace-nowrap transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#F97316] text-white shadow-2xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <span>{t(`dashboard.statuses.${st.id}`)}</span>
                  <span
                    className={`text-[11px] px-1.5 py-0.2 rounded-full ${
                      active ? 'bg-white/20 text-white' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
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
                className="p-1.5 text-slate-400 hover:text-[#EA580C] rounded-lg transition shrink-0 cursor-pointer"
                title={L('Limpar filtros', 'Clear filters', 'Limpiar filtros')}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 3. Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 font-sans tabular-nums">
        {/* Card 1: Treinado x Não Realizado */}
        <div className="bg-white dark:bg-[#111827] p-3.5 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
            <span className="truncate">{L('Adesão', 'Adherence', 'Adhesión')}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <div className="text-xl sm:text-3xl font-bold text-[#111827] dark:text-white leading-tight">
              {kpis.trainedTotal}
              <span className="text-xs sm:text-sm font-medium text-slate-400 dark:text-slate-500"> / {kpis.dueSessions}</span>
            </div>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
              {kpis.adherencePct}%
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full bg-[#10B981] rounded-full transition-all duration-300" style={{ width: `${Math.min(100, kpis.adherencePct)}%` }} />
          </div>
          <div className="space-y-0.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between gap-1">
              <span className="truncate">{kpis.missedCount} {L('não realizado(s)', 'missed', 'no realizado(s)')}</span>
              {kpis.overAlertCount > 0 && <span className="text-[#EA580C] dark:text-orange-400 font-semibold shrink-0">{kpis.overAlertCount} {L('alerta', 'alert', 'alerta')}</span>}
            </div>
            {kpis.futureCount > 0 && (
              <div className="text-[10px] text-slate-400 dark:text-slate-500 truncate">
                {kpis.total} {L('no período', 'in period', 'en el período')} ({kpis.futureCount} {L('futuros', 'upcoming', 'futuros')})
              </div>
            )}
          </div>
        </div>

        {/* Card 2: Volume Total (km) */}
        <div className="bg-white dark:bg-[#111827] p-3.5 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
            <span className="truncate">{L('Distância', 'Distance', 'Distancia')}</span>
            <Route className="w-4 h-4 text-[#06B6D4] shrink-0" />
          </div>
          <div className="flex flex-wrap items-baseline gap-x-1">
            <span className="text-xl sm:text-3xl font-bold text-[#111827] dark:text-white leading-tight">
              {formatKm(kpis.actualKm)} <span className="text-xs sm:text-sm font-semibold text-slate-500 dark:text-slate-400">km</span>
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#06B6D4] rounded-full transition-all duration-300"
              style={{ width: `${kpis.plannedKm > 0 ? Math.min(100, (kpis.actualKm / kpis.plannedKm) * 100) : 0}%` }}
            />
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {L('Plan:', 'Plan:', 'Plan:')} <span className="font-semibold text-slate-700 dark:text-slate-200">{formatKm(kpis.plannedKm)} km</span>
          </div>
        </div>

        {/* Card 3: Tempo Total */}
        <div className="bg-white dark:bg-[#111827] p-3.5 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
            <span className="truncate">{L('Tempo', 'Time', 'Tiempo')}</span>
            <Clock className="w-4 h-4 text-[#F97316] shrink-0" />
          </div>
          <div className="text-xl sm:text-3xl font-bold text-[#111827] dark:text-white leading-tight truncate">
            {formatMinutesToHours(kpis.actualMin)}
          </div>
          <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#F97316] rounded-full transition-all duration-300"
              style={{ width: `${kpis.plannedMin > 0 ? Math.min(100, (kpis.actualMin / kpis.plannedMin) * 100) : 0}%` }}
            />
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {L('Meta:', 'Goal:', 'Meta:')} <span className="font-semibold text-slate-700 dark:text-slate-200">{formatMinutesToHours(kpis.plannedMin)}</span>
          </div>
        </div>

        {/* Card 4: Carga TSS & FC Média */}
        <div className="bg-white dark:bg-[#111827] p-3.5 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
            <span className="truncate">{L('Carga TSS', 'TSS Load', 'Carga TSS')}</span>
            <Flame className="w-4 h-4 text-[#F43F5E] shrink-0" />
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <div className="text-xl sm:text-3xl font-bold text-[#111827] dark:text-white leading-tight">
              {kpis.actualTss}
              <span className="text-xs font-medium text-slate-400 dark:text-slate-500"> / {kpis.plannedTss}</span>
            </div>
            {kpis.avgHr && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded-full">
                <HeartPulse className="w-3 h-3" />
                {kpis.avgHr} bpm
              </span>
            )}
          </div>
          <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#F43F5E] rounded-full transition-all duration-300"
              style={{ width: `${kpis.plannedTss > 0 ? Math.min(100, (kpis.actualTss / kpis.plannedTss) * 100) : 0}%` }}
            />
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {L('Estresse acumulado', 'Accumulated stress', 'Estrés acumulado')}
          </div>
        </div>
      </div>

      {/* 3b. Monitor de Carga Aguda vs Crônica (ACWR / ATL / CTL / TSB) */}
      {loadMetrics && (() => {
        const st = loadMetrics.acwrStatus || 'NO_DATA';
        const ratio = Number(loadMetrics.acwrRatio ?? 0).toFixed(2);
        const cls = st === 'OPTIMAL'
          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
          : st === 'WARNING'
            ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
            : st === 'HIGH_RISK'
              ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800'
              : st === 'UNDERTRAINING'
                ? 'bg-sky-100 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800'
                : st === 'CALIBRATING'
                  ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700';
        const lbl = st === 'OPTIMAL'
          ? L('Zona Ótima (0.8–1.3)', 'Optimal Zone (0.8–1.3)', 'Zona Óptima (0.8–1.3)')
          : st === 'WARNING'
            ? L('Atenção (1.3–1.5)', 'Caution (1.3–1.5)', 'Atención (1.3–1.5)')
            : st === 'HIGH_RISK'
              ? L('Risco Alto (>1.5)', 'High Risk (>1.5)', 'Riesgo Alto (>1.5)')
              : st === 'UNDERTRAINING'
                ? L('Carga Baixa (<0.8)', 'Low Load (<0.8)', 'Carga Baja (<0.8)')
                : st === 'CALIBRATING'
                  ? L('Em calibração (<28d)', 'Calibrating (<28d)', 'En calibración (<28d)')
                  : L('Sem histórico 28d', 'No 28d history', 'Sin historial 28d');

        return (
          <div className="bg-white dark:bg-[#111827] p-3.5 sm:px-4 sm:py-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-2.5 md:gap-3 font-sans tabular-nums">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Activity className="w-4 h-4 text-[#F97316] shrink-0" />
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                  {L('Monitor de Carga & Risco (EWMA)', 'Load & Risk Monitor (EWMA)', 'Monitor de Carga y Riesgo (EWMA)')}
                </span>
                <LoadMetricsInfoButton
                  atl={loadMetrics.fatigueAtl ?? 0}
                  ctl={loadMetrics.fitnessCtl ?? 0}
                  tsb={loadMetrics.formTsb ?? 0}
                  acwrRatio={loadMetrics.acwrRatio ?? 0}
                  acwrStatus={st}
                />
              </div>
              <span className={`md:hidden px-2 py-0.5 rounded-full border font-semibold text-[11px] shrink-0 ${cls}`}>
                {st === 'CALIBRATING' ? L('Em calibração', 'Calibrating', 'Calibrando') : st === 'NO_DATA' ? L('Sem base', 'No data', 'Sin base') : `ACWR ${ratio}`}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 md:flex md:items-center md:gap-5 text-xs">
              <div className="bg-slate-50 dark:bg-[#1E293B] md:bg-transparent md:dark:bg-transparent rounded-lg p-2 md:p-0 text-center md:text-left">
                <span className="block md:inline text-[10px] md:text-xs text-slate-400">ATL (7d) </span>
                <strong className="text-sm md:text-xs font-bold text-[#111827] dark:text-white">{loadMetrics.fatigueAtl ?? 0}</strong>
              </div>
              <div className="bg-slate-50 dark:bg-[#1E293B] md:bg-transparent md:dark:bg-transparent rounded-lg p-2 md:p-0 text-center md:text-left">
                <span className="block md:inline text-[10px] md:text-xs text-slate-400">CTL (28d) </span>
                <strong className="text-sm md:text-xs font-bold text-[#111827] dark:text-white">{loadMetrics.fitnessCtl ?? 0}</strong>
              </div>
              <div className="bg-slate-50 dark:bg-[#1E293B] md:bg-transparent md:dark:bg-transparent rounded-lg p-2 md:p-0 text-center md:text-left">
                <span className="block md:inline text-[10px] md:text-xs text-slate-400">TSB </span>
                <strong className={`text-sm md:text-xs font-bold ${(loadMetrics.formTsb ?? 0) < -15 ? 'text-rose-600 dark:text-rose-400' : ((loadMetrics.formTsb ?? 0) >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400')}`}>
                  {(loadMetrics.formTsb ?? 0) >= 0 ? `+${loadMetrics.formTsb ?? 0}` : loadMetrics.formTsb}
                </strong>
              </div>
              <span className={`hidden md:inline-block px-2.5 py-1 rounded-full border font-semibold text-[11px] ${cls}`}>
                {st === 'CALIBRATING' || st === 'NO_DATA' ? lbl : `ACWR ${ratio} • ${lbl}`}
              </span>
            </div>

            <div className="md:hidden text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-2">
              <span>{L('Status ACWR:', 'ACWR Status:', 'Estado ACWR:')}</span>
              <span className="font-semibold text-slate-700 dark:text-slate-200">{lbl}</span>
            </div>
          </div>
        );
      })()}

      {/* 4. Main Charts Grid: Evolution Line/Area + Donut Pie Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Left: Evolution Chart (Cols 1-8) */}
        <div className="lg:col-span-8 bg-white dark:bg-[#111827] p-3.5 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3 sm:space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <span className="text-[10px] font-sans font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                {L('Evolução Temporal', 'Timeline Progress', 'Evolución Temporal')}
              </span>
              <h2 className="text-base sm:text-lg font-bold font-['Outfit'] text-[#111827] dark:text-white">
                {L('Planejado vs Realizado', 'Planned vs Actual', 'Planificado vs Realizado')}
              </h2>
            </div>

            <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl font-sans text-xs font-semibold overflow-x-auto max-w-full self-start sm:self-auto">
              {[
                { id: 'distance', label: L('Distância', 'Distance', 'Distancia') },
                { id: 'duration', label: L('Duração', 'Duration', 'Duración') },
                { id: 'tss', label: 'TSS' },
                { id: 'adherence', label: L('Adesão %', 'Adherence %', 'Adhesión %') }
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setEvolutionMetric(m.id)}
                  className={`px-2.5 py-1.5 rounded-lg whitespace-nowrap transition cursor-pointer ${
                    evolutionMetric === m.id
                      ? 'bg-[#111827] dark:bg-[#F97316] text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 text-xs font-sans text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-[#F97316] inline-block" />
                <strong className="text-[#111827] dark:text-white font-semibold">{L('Realizado', 'Actual', 'Realizado')}</strong>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-0.5 border-t-2 border-dashed border-slate-400 inline-block" />
                {L('Planejado', 'Planned', 'Planificado')}
              </span>
            </div>
            <span className="md:hidden text-[11px] text-slate-400 dark:text-slate-500">{L('Toque no ponto', 'Tap point', 'Toca el punto')}</span>
          </div>

          <EvolutionChart
            series={evolutionSeries}
            metricKey={evolutionMetric}
            unitLabel={evolutionUnit}
            L={L}
            isDark={isDark}
          />
        </div>

        {/* Right: Pie / Donut Chart (Cols 9-12) */}
        <div className="lg:col-span-4 bg-white dark:bg-[#111827] p-3.5 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between space-y-3 sm:space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <span className="text-[10px] font-sans font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                {L('Proporção', 'Breakdown', 'Proporción')}
              </span>
              <h2 className="text-base font-bold font-['Outfit'] text-[#111827] dark:text-white">
                {donutMode === 'status' ? L('Treinado x Não Realizado', 'Trained vs Missed', 'Entrenado vs No Realizado') : L('Por Modalidade', 'By Modality', 'Por Modalidad')}
              </h2>
            </div>

            <div className="flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg font-sans text-xs font-semibold shrink-0">
              <button
                type="button"
                onClick={() => { setDonutMode('status'); setHoveredDonutIdx(null); }}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                  donutMode === 'status' ? 'bg-[#111827] dark:bg-[#F97316] text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {L('Status', 'Status', 'Estado')}
              </button>
              <button
                type="button"
                onClick={() => { setDonutMode('modality'); setHoveredDonutIdx(null); }}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                  donutMode === 'modality' ? 'bg-[#111827] dark:bg-[#F97316] text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {L('Esporte', 'Sport', 'Deporte')}
              </button>
            </div>
          </div>

          <DonutChart
            segments={donutSegments}
            centerTop={donutMode === 'status' ? `${kpis.adherencePct}%` : `${kpis.total}`}
            centerBottom={donutMode === 'status' ? L('Adesão', 'Adherence', 'Adhesión') : L('Sessões', 'Sessions', 'Sesiones')}
            emptyLabel={L('Sem dados no filtro', 'No data in filter', 'Sin datos en el filtro')}
            hoveredIdx={hoveredDonutIdx}
            onHover={setHoveredDonutIdx}
            isDark={isDark}
          />

          <div className="space-y-1 font-sans tabular-nums text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
            {donutSegments.map((seg, idx) => {
              const total = donutSegments.reduce((s, x) => s + x.value, 0) || 1;
              const pct = Math.round((seg.value / total) * 100);
              return (
                <div
                  key={seg.id}
                  onMouseEnter={() => setHoveredDonutIdx(idx)}
                  onMouseLeave={() => setHoveredDonutIdx(null)}
                  onClick={() => setHoveredDonutIdx(hoveredDonutIdx === idx ? null : idx)}
                  className={`flex items-center justify-between px-2 py-1.5 rounded-lg transition cursor-pointer ${
                    hoveredDonutIdx === idx ? 'bg-slate-100 dark:bg-slate-800' : ''
                  }`}
                >
                  <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-medium">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                    {seg.label}
                  </span>
                  <span className="text-slate-900 dark:text-white font-semibold">
                    {seg.value} <span className="text-slate-400 dark:text-slate-500 font-normal">({pct}%)</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 5. Bottom Grid: Grouped Bar Chart by Modality + Recent Filtered Workouts List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Grouped Bar Chart (Cols 1-5) */}
        <div className="lg:col-span-5 bg-white dark:bg-[#111827] p-3.5 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <span className="text-[10px] font-sans font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                {L('Comparativo por Modalidade', 'Comparison by Modality', 'Comparativa por Modalidad')}
              </span>
              <h2 className="text-base font-bold font-['Outfit'] text-[#111827] dark:text-white">
                {L('Planejado vs Realizado', 'Planned vs Actual', 'Planificado vs Realizado')}
              </h2>
            </div>

            <div className="flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg font-sans text-xs font-semibold shrink-0">
              {[
                { id: 'distance', label: 'km' },
                { id: 'duration', label: 'min' },
                { id: 'count', label: L('qtd', 'qty', 'cant') }
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setBarMetric(m.id)}
                  className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                    barMetric === m.id ? 'bg-[#111827] dark:bg-[#F97316] text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {modalityBars.length === 0 ? (
            <div className="py-10 text-center text-slate-400 dark:text-slate-500 font-sans text-xs">
              {L('Sem sessões para comparar no período.', 'No sessions to compare in period.', 'Sin sesiones para comparar en el período.')}
            </div>
          ) : (
            <div className="space-y-3.5">
              {modalityBars.map((g) => {
                const planVal = barMetric === 'distance' ? g.plannedDist : barMetric === 'duration' ? g.plannedMin : g.plannedCount;
                const actVal = barMetric === 'distance' ? g.actualDist : barMetric === 'duration' ? g.actualMin : g.trainedCount;
                const planPct = Math.min(100, (planVal / maxBarValue) * 100);
                const actPct = Math.min(100, (actVal / maxBarValue) * 100);
                const unit = barMetric === 'distance' ? 'km' : barMetric === 'duration' ? 'm' : 'x';

                return (
                  <div key={g.id} className="space-y-1.5 font-sans tabular-nums text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#111827] dark:text-white flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: g.color }} />
                        {g.label}
                      </span>
                      <span className="text-xs text-slate-400 dark:text-slate-500">
                        <strong className="text-[#111827] dark:text-white font-semibold">{formatKm(actVal)}{unit}</strong> / {formatKm(planVal)}{unit}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 w-9 font-medium">{L('Plan', 'Plan', 'Plan')}</span>
                        <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div className="h-full bg-slate-300 dark:bg-slate-600 rounded-full transition-all duration-300" style={{ width: `${planPct}%` }} />
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-[#F97316] font-semibold w-9">{L('Real', 'Actual', 'Real')}</span>
                        <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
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
        <div className="lg:col-span-7 bg-white dark:bg-[#111827] p-3.5 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <span className="text-[10px] font-sans font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                {L('Detalhamento do Filtro', 'Filter Breakdown', 'Detalle del Filtro')}
              </span>
              <h2 className="text-base font-bold font-['Outfit'] text-[#111827] dark:text-white">
                {L(`Sessões no Período (${filteredWorkouts.length})`, `Sessions in Period (${filteredWorkouts.length})`, `Sesiones en el Período (${filteredWorkouts.length})`)}
              </h2>
            </div>
            <span className="text-xs font-sans text-slate-400 dark:text-slate-500 hidden sm:inline">
              {L('Clique para abrir detalhes', 'Click to view details', 'Haz clic para ver detalles')}
            </span>
          </div>

          {filteredWorkouts.length === 0 ? (
            <div className="py-10 text-center text-slate-400 dark:text-slate-500 font-sans text-xs">
              {L('Nenhuma sessão encontrada com os filtros atuais.', 'No sessions found with current filters.', 'No se encontraron sesiones con los filtros actuales.')}
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 md:max-h-[380px] md:overflow-y-auto md:pr-1">
                {(showAllSessions ? filteredWorkouts : filteredWorkouts.slice(0, 8)).map((w) => {
                  const schema = getModalitySchema(w.modality);
                  const st = w._cls.state;
                  const pill =
                    st === 'COMPLETED'
                      ? { text: L('Cumprido', 'Completed', 'Completado'), cls: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' }
                      : st === 'PARTIAL'
                        ? { text: L('Parcial', 'Partial', 'Parcial'), cls: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800' }
                        : st === 'OVER_ALERT'
                          ? { text: L('Alerta +20%', 'Alert +20%', 'Alerta +20%'), cls: 'bg-orange-50 dark:bg-orange-950/60 text-[#EA580C] dark:text-orange-300 border-orange-300 dark:border-orange-700' }
                          : st === 'MISSED'
                            ? { text: L('Não realizado', 'Missed', 'No realizado'), cls: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800' }
                            : { text: L('Planejado', 'Planned', 'Planificado'), cls: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700' };

                  return (
                    <div
                      key={w.id}
                      onClick={() => onSelectWorkout?.(w)}
                      className="py-3 px-2 flex items-center justify-between gap-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 active:bg-slate-100 dark:active:bg-slate-800 rounded-xl transition cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-10 h-10 rounded-xl ${schema.categoryMeta.accentBg} border ${schema.categoryMeta.accentBorder} flex items-center justify-center shrink-0`}>
                          <GoogleIcon name={schema.modality.icon} className={`w-5 h-5 ${schema.categoryMeta.accentText}`} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold font-sans text-[#111827] dark:text-white truncate">
                            {w.title}
                          </div>
                          <div className="text-xs font-sans tabular-nums text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap mt-0.5">
                            <span>{formatDateBr(w.date)}</span>
                            <span>•</span>
                            <span>{getModalityLabel(schema.modality, lang)}</span>
                            {w.actualDistanceKm != null || w.plannedDistanceKm != null ? (
                              <>
                                <span>•</span>
                                <span>
                                  <strong className="text-[#111827] dark:text-white font-semibold">{w.actualDistanceKm ?? 0}</strong> / {w.plannedDistanceKm ?? 0} km
                                </span>
                              </>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`text-[11px] font-sans font-semibold px-2.5 py-0.5 rounded-full border whitespace-nowrap ${pill.cls}`}>
                          {pill.text}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {filteredWorkouts.length > 8 && (
                <button
                  type="button"
                  onClick={() => setShowAllSessions((prev) => !prev)}
                  className="w-full py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#1E293B] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-sans font-semibold text-slate-700 dark:text-slate-200 transition cursor-pointer"
                >
                  {showAllSessions
                    ? L('Mostrar menos', 'Show less', 'Mostrar menos')
                    : L(`Ver todas as ${filteredWorkouts.length} sessões`, `View all ${filteredWorkouts.length} sessions`, `Ver todas las ${filteredWorkouts.length} sesiones`)}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
