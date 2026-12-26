import React, { useState, useEffect, useCallback, useMemo } from 'react';
import GoogleIcon, {
  Clock,
  Zap,
  TrendingUp,
  Target,
  Sparkles,
  Activity,
  RefreshCw
} from './GoogleIcon';
import CalendarControlBar, { CalendarPeriodBar } from './CalendarControlBar';
import LoadMetricsInfoButton from './LoadMetricsInfoButton';
import { api } from '../services/api';
import { getModalitySchema, matchesModalityFilter } from '../schemas/modalitySchema';
import { useI18n } from '../i18n/I18nContext';

const PT_MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

const PT_MONTHS_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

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

const formatDuration = (totalMinutes) => {
  const mins = Math.max(0, Math.round(totalMinutes || 0));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
};

const getWorkoutColor = (wk) => {
  const indicator = wk.borderIndicatorColor?.toUpperCase();
  if (indicator === 'LIME') return 'lime';
  if (indicator === 'CORAL') return 'coral';
  if (indicator === 'CYAN') return 'cyan';
  if (indicator === 'AMBER') return 'amber';

  return getModalitySchema(wk.modality).categoryMeta.monthlyColor || 'slate';
};

const matchesFilter = (wk, filter) => matchesModalityFilter(wk.modality, filter);

export default function MonthlyCalendarView({ athleteId = 1, refreshTrigger = 0, onViewWeekly, onSelectWorkout, onOpenEventPlanner, onOpenEventReplan }) {
  const { t, L, monthsFull, monthsShort, weekdaysShort } = useI18n();
  const today = useMemo(() => new Date(), []);
  const todayStr = useMemo(() => formatIsoDate(today), [today]);

  const [currentMonth, setCurrentMonth] = useState(() => new Date().getMonth() + 1);
  const [currentYear, setCurrentYear] = useState(() => new Date().getFullYear());
  const [activeFilter, setActiveFilter] = useState('TODOS');
  const [calendarData, setCalendarData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showMacrocycle, setShowMacrocycle] = useState(false);

  const fetchMonthlyData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getMonthlyCalendar(athleteId, currentMonth, currentYear);
      setCalendarData(data);
    } finally {
      setLoading(false);
    }
  }, [athleteId, currentMonth, currentYear]);

  useEffect(() => {
    fetchMonthlyData();
  }, [fetchMonthlyData, refreshTrigger]);

  const handlePrevMonth = () => {
    if (currentMonth === 1) {
      setCurrentMonth(12);
      setCurrentYear(prev => prev - 1);
    } else {
      setCurrentMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 12) {
      setCurrentMonth(1);
      setCurrentYear(prev => prev + 1);
    } else {
      setCurrentMonth(prev => prev + 1);
    }
  };

  const handleGoToToday = () => {
    const now = new Date();
    setCurrentMonth(now.getMonth() + 1);
    setCurrentYear(now.getFullYear());
  };

  const workouts = useMemo(() => {
    const list = Array.isArray(calendarData?.workouts) ? calendarData.workouts : [];
    const targetPrefix = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;
    return list.filter(w => typeof w.date === 'string' && w.date.startsWith(targetPrefix));
  }, [calendarData, currentMonth, currentYear]);

  const weeks = useMemo(() => {
    const firstDay = new Date(currentYear, currentMonth - 1, 1);
    const lastDay = new Date(currentYear, currentMonth, 0);

    const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
    const gridStart = new Date(currentYear, currentMonth - 1, 1 - startOffset);

    const endOffset = 6 - ((lastDay.getDay() + 6) % 7);
    const gridEnd = new Date(currentYear, currentMonth - 1, lastDay.getDate() + endOffset);

    const workoutsByDate = {};
    for (const wk of workouts) {
      if (!matchesFilter(wk, activeFilter)) continue;
      if (!workoutsByDate[wk.date]) workoutsByDate[wk.date] = [];
      workoutsByDate[wk.date].push(wk);
    }

    const builtWeeks = [];
    const cursor = new Date(gridStart);

    while (cursor <= gridEnd) {
      const weekDays = [];
      let weekDist = 0;
      let weekMins = 0;
      let weekTss = 0;
      let hasToday = false;
      const weekIso = getIsoWeekNumber(cursor);

      for (let i = 0; i < 7; i++) {
        const d = new Date(cursor);
        const dateStr = formatIsoDate(d);
        const isOtherMonth = d.getMonth() !== currentMonth - 1;
        const isToday = dateStr === todayStr;
        if (isToday) hasToday = true;

        const dayWorkouts = (workoutsByDate[dateStr] || []).map((wk) => {
          const distVal = wk.actualDistanceKm ?? wk.plannedDistanceKm;
          const durVal = wk.actualDurationMinutes ?? wk.plannedDurationMinutes ?? 0;
          const tssVal = wk.actualTss ?? wk.plannedTss ?? 0;

          if (!isOtherMonth) {
            weekDist += Number(distVal || 0);
            weekMins += Number(durVal || 0);
            weekTss += Number(tssVal || 0);
          }

          return {
            ...wk,
            dist: distVal != null ? `${distVal}km` : (durVal ? `${durVal} min` : null),
            color: getWorkoutColor(wk)
          };
        });

        const dayTotalDist = dayWorkouts.reduce((acc, wk) => acc + Number(wk.actualDistanceKm ?? wk.plannedDistanceKm ?? 0), 0);
        const dayTotalMins = dayWorkouts.reduce((acc, wk) => acc + Number(wk.actualDurationMinutes ?? wk.plannedDurationMinutes ?? 0), 0);

        weekDays.push({
          dateStr,
          day: String(d.getDate()).padStart(2, '0'),
          weekdayLabel: weekdaysShort[i] || '',
          isOtherMonth,
          isToday,
          workouts: dayWorkouts,
          total: dayWorkouts.length > 1 ? `${dayTotalDist.toFixed(1)} km • ${formatDuration(dayTotalMins)}` : null
        });

        cursor.setDate(cursor.getDate() + 1);
      }

      const activeWorkoutsCount = weekDays.reduce((acc, d) => acc + d.workouts.length, 0);

      builtWeeks.push({
        weekNum: `${t('monthly.weekPrefix', { num: String(weekIso).padStart(2, '0') })}${hasToday ? ` ${t('monthly.currentWeekTag')}` : ''}`,
        name: activeWorkoutsCount > 0
          ? (activeWorkoutsCount === 1 ? t('monthly.sessionLabel') : t('monthly.sessionsLabel', { count: activeWorkoutsCount }))
          : t('monthly.noSessions'),
        dist: `${weekDist.toFixed(1)} km`,
        time: formatDuration(weekMins),
        tss: `TSS ${weekTss}`,
        tssColor: hasToday
          ? 'bg-[#F97316] text-white font-bold'
          : weekTss > 0
            ? 'bg-lime-100 dark:bg-emerald-950/60 text-lime-800 dark:text-emerald-300 border-lime-300 dark:border-emerald-800'
            : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700',
        isCurrent: hasToday,
        days: weekDays
      });
    }

    return builtWeeks;
  }, [currentYear, currentMonth, workouts, activeFilter, todayStr, t, weekdaysShort]);

  const monthlyStats = useMemo(() => {
    const filtered = workouts.filter(w => matchesFilter(w, activeFilter));
    const totalVolumeKm = filtered.reduce((sum, w) => sum + Number(w.actualDistanceKm ?? w.plannedDistanceKm ?? 0), 0);
    const totalMinutes = filtered.reduce((sum, w) => sum + Number(w.actualDurationMinutes ?? w.plannedDurationMinutes ?? 0), 0);
    const totalTss = filtered.reduce((sum, w) => sum + Number(w.actualTss ?? w.plannedTss ?? 0), 0);

    const cyclingKm = workouts
      .filter(w => getModalitySchema(w.modality).id === 'CYCLING')
      .reduce((sum, w) => sum + Number(w.actualDistanceKm ?? w.plannedDistanceKm ?? 0), 0);
    const runningKm = workouts
      .filter(w => getModalitySchema(w.modality).id === 'RUN_WALK')
      .reduce((sum, w) => sum + Number(w.actualDistanceKm ?? w.plannedDistanceKm ?? 0), 0);
    const swimmingKm = workouts
      .filter(w => getModalitySchema(w.modality).id === 'SWIMMING')
      .reduce((sum, w) => sum + Number(w.actualDistanceKm ?? w.plannedDistanceKm ?? 0), 0);
    const strengthCount = workouts
      .filter(w => getModalitySchema(w.modality).id === 'GYM_STRENGTH')
      .length;

    const targetKm = Number(calendarData?.monthlyTargetKm ?? 0);
    const targetTss = Number(calendarData?.monthlyTargetTss ?? 0);
    const plannedMinutes = workouts.reduce((sum, w) => sum + Number(w.plannedDurationMinutes ?? 0), 0);

    return {
      totalVolumeKm,
      targetKm: Math.round(targetKm * 10) / 10,
      volumePct: targetKm > 0 ? Math.min(100, Math.round((totalVolumeKm / targetKm) * 1000) / 10) : 0,
      totalDurationFormatted: formatDuration(totalMinutes),
      plannedDurationFormatted: formatDuration(plannedMinutes),
      durationPct: plannedMinutes > 0 ? Math.min(100, Math.round((totalMinutes / plannedMinutes) * 100)) : 0,
      totalTss,
      targetTss,
      avgWeeklyTss: weeks.length > 0 ? Math.round(totalTss / weeks.length) : 0,
      fatigueAtl: calendarData?.fatigueAtl ?? 0,
      fitnessCtl: calendarData?.fitnessCtl ?? 0,
      formTsb: calendarData?.formTsb ?? 0,
      acwrRatio: Number(calendarData?.acwrRatio ?? 0),
      acwrStatus: calendarData?.acwrStatus || 'NO_DATA',
      cyclingKm,
      runningKm,
      swimmingKm,
      strengthCount
    };
  }, [workouts, activeFilter, calendarData, weeks.length]);

  const primaryGoal = useMemo(() => {
    const goals = calendarData?.targetGoals || [];
    if (goals.length === 0) {
      return {
        isEmpty: true,
        title: L('Nenhum Evento Cadastrado', 'No Event Scheduled', 'Ningún Evento Registrado'),
        subtitle: L('Crie sua próxima meta com o Treinador IA', 'Create your next goal with the AI Coach', 'Crea tu próxima meta con el Entrenador IA'),
        daysRemaining: '--',
        weeksRemaining: '--',
        currentPhase: L('Sem ciclo ativo', 'No active cycle', 'Sin ciclo activo'),
        cyclingTargetKm: 0,
        runningTargetKm: 0,
        swimmingTargetKm: 0,
        strengthTargetSessions: 0
      };
    }
    const futureGoals = goals
      .filter(g => g.targetDate && g.targetDate >= todayStr)
      .sort((a, b) => a.targetDate.localeCompare(b.targetDate));
    return futureGoals[0] || goals[0];
  }, [calendarData, todayStr]);

  const monthTitle = `${monthsFull[currentMonth - 1]} ${currentYear}`;
  const todayLabel = t('monthly.todayShort', { date: `${String(today.getDate()).padStart(2, '0')} ${monthsShort[today.getMonth()]}` });
  const isCurrentMonth = currentMonth === today.getMonth() + 1 && currentYear === today.getFullYear();

  const cycTarget = primaryGoal.isEmpty ? Math.max(1, monthlyStats.cyclingKm || 1) : (primaryGoal.cyclingTargetKm || 100);
  const runTarget = primaryGoal.isEmpty ? Math.max(1, monthlyStats.runningKm || 1) : (primaryGoal.runningTargetKm || 50);
  const swimTarget = primaryGoal.isEmpty ? Math.max(1, monthlyStats.swimmingKm || 1) : (primaryGoal.swimmingTargetKm || 10);
  const strTarget = primaryGoal.isEmpty ? Math.max(1, monthlyStats.strengthCount || 1) : (primaryGoal.strengthTargetSessions || 8);

  return (
    <div className="max-w-[1720px] mx-auto px-3 sm:px-6 py-3 sm:py-5 flex flex-col gap-2.5 sm:gap-4">

      {/* 1. Event Loading Bar */}
      <CalendarControlBar
        athleteId={athleteId}
        refreshTrigger={refreshTrigger}
        onOpenEventPlanner={onOpenEventPlanner}
        onOpenEventReplan={onOpenEventReplan}
      />

      {/* 2. Monthly Grid & Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">

        {/* Monthly Calendar Matrix (Cols 1 to 9) */}
        <div className="lg:col-span-9 flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-[#111827] shadow-xs">
          <CalendarPeriodBar
            mode="monthly"
            onSelectWeekly={onViewWeekly}
            dateLabel={monthTitle}
            onPrev={handlePrevMonth}
            onNext={handleNextMonth}
            prevTitle={t('monthly.prevMonth')}
            nextTitle={t('monthly.nextMonth')}
            isCurrentPeriod={isCurrentMonth}
            onToday={handleGoToToday}
            filterModality={activeFilter}
            onChangeFilterModality={setActiveFilter}
          />
          {/* Mobile Native Weekly Agenda Cards (zero horizontal scroll) */}
          <div className="md:hidden p-2.5 space-y-2.5 bg-slate-50/50 dark:bg-[#0B1120] font-sans">
            {loading ? (
              <div className="p-6 bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
                {t('monthly.loadingMonth', { month: monthTitle })}
              </div>
            ) : (
              weeks.map((w, idx) => {
                const daysWithWorkouts = w.days.filter(d => d.workouts && d.workouts.length > 0);
                return (
                  <div
                    key={idx}
                    className={`bg-white dark:bg-[#111827] rounded-2xl border overflow-hidden shadow-2xs ${
                      w.isCurrent ? 'border-orange-300 dark:border-orange-500/60 ring-1 ring-orange-200/70 dark:ring-orange-500/30' : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div
                      className={`px-3.5 py-2.5 flex items-center justify-between gap-2 border-b ${
                        w.isCurrent
                          ? 'bg-orange-50/75 dark:bg-orange-500/15 border-orange-200/70 dark:border-orange-500/30'
                          : 'bg-slate-50/85 dark:bg-slate-800/70 border-slate-100 dark:border-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-['Outfit'] font-bold text-[13px] text-[#111827] dark:text-white flex items-center gap-1.5 truncate">
                          <span>{w.weekNum}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{w.name}</div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 tabular-nums text-[11px]">
                        <span className="font-bold text-[#111827] dark:text-white">{w.dist}</span>
                        <span className="text-slate-300 dark:text-slate-600">•</span>
                        <span className="text-slate-500 dark:text-slate-400 font-medium">{w.time}</span>
                      </div>
                    </div>

                    {daysWithWorkouts.length === 0 ? (
                      <div className="px-3.5 py-2.5 text-xs text-slate-400 dark:text-slate-500">
                        {t('monthly.noWeekSessions')}
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {daysWithWorkouts.map((d) => (
                          <div
                            key={d.dateStr}
                            className={`p-3 space-y-2 ${d.isToday ? 'bg-orange-50/35 dark:bg-orange-500/10' : ''}`}
                          >
                            <div className="flex items-center justify-between text-xs tabular-nums">
                              <span className={`font-semibold flex items-center gap-1.5 ${d.isToday ? 'text-[#EA580C] dark:text-orange-400' : 'text-slate-700 dark:text-slate-200'}`}>
                                <span>{d.weekdayLabel ? `${d.weekdayLabel} • ${d.day}` : t('monthly.mobileDayPrefix', { day: d.day })}</span>
                                {d.isToday && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-orange-100 dark:bg-orange-500/20 text-[#EA580C] dark:text-orange-300">
                                    {t('monthly.todayBadge')}
                                  </span>
                                )}
                              </span>
                              {d.total && <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">{d.total}</span>}
                            </div>
                            <div className="space-y-1.5">
                              {d.workouts.map((wk, wkIdx) => {
                                const schema = getModalitySchema(wk.modality);
                                const status = wk.executionStatus?.toUpperCase();
                                const rowTone = wk.color === 'lime'
                                  ? 'bg-emerald-50/75 dark:bg-emerald-950/45 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-950 dark:text-emerald-100'
                                  : wk.color === 'coral'
                                    ? 'bg-rose-50/75 dark:bg-rose-950/45 border-rose-200/80 dark:border-rose-800/70 text-rose-950 dark:text-rose-100'
                                    : wk.color === 'cyan'
                                      ? 'bg-cyan-50/75 dark:bg-cyan-950/45 border-cyan-200/80 dark:border-cyan-800/70 text-cyan-950 dark:text-cyan-100'
                                      : wk.color === 'amber'
                                        ? 'bg-amber-50/75 dark:bg-amber-950/45 border-amber-200/80 dark:border-amber-800/70 text-amber-950 dark:text-amber-100'
                                        : 'bg-slate-50/80 dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700 text-slate-800 dark:text-slate-200';
                                return (
                                  <button
                                    key={wk.id || wkIdx}
                                    type="button"
                                    onClick={() => onSelectWorkout(wk)}
                                    className={`w-full text-left min-h-[46px] px-3 py-2 rounded-xl border transition active:scale-[0.99] flex items-center justify-between gap-2.5 cursor-pointer select-none [-webkit-tap-highlight-color:transparent] ${rowTone}`}
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <div className="w-7 h-7 rounded-full bg-white/95 dark:bg-slate-900 border border-black/5 dark:border-white/10 flex items-center justify-center shrink-0">
                                        <GoogleIcon name={schema.icon} className="w-3.5 h-3.5 text-slate-700 dark:text-slate-200" />
                                      </div>
                                      <div className="min-w-0">
                                        <div className="font-['Outfit'] font-semibold text-[13px] leading-snug text-[#111827] dark:text-white truncate">
                                          {wk.title}
                                        </div>
                                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate">
                                          {schema.label}
                                          {status === 'COMPLETED' ? ` • ${t('weekly.statuses.COMPLETED')}` : status === 'PARTIAL' ? ` • ${t('weekly.statuses.PARTIAL')}` : status === 'MISSED' ? ` • ${t('weekly.statuses.MISSED')}` : ''}
                                        </div>
                                      </div>
                                    </div>
                                    {wk.dist && (
                                      <span className="font-sans text-xs font-bold tabular-nums text-[#111827] dark:text-white shrink-0">
                                        {wk.dist}
                                      </span>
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
                );
              })
            )}
          </div>

          {/* Desktop 7-column Grid */}
          <div className="hidden md:block overflow-x-auto p-2.5 pb-2 bg-slate-50/40 dark:bg-[#0B1120]/60 font-sans">
            <div className="min-w-[680px] space-y-4">
              {/* Days of week header */}
              <div className="bg-[#111827] dark:bg-slate-900 text-white rounded-t-xl grid grid-cols-7 text-center font-sans text-xs font-bold py-2.5 border-b border-transparent dark:border-slate-800">
                {weekdaysShort.map((wd) => (
                  <div key={wd}>{wd}</div>
                ))}
              </div>

          {loading ? (
            <div className="p-10 bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 text-center text-slate-500 dark:text-slate-400 text-sm">
              {t('monthly.loadingMonth', { month: monthTitle })}
            </div>
          ) : (
            weeks.map((w, idx) => (
              <div
                key={idx}
                className={`kinetic-card bg-white dark:bg-[#111827] rounded-xl border overflow-hidden ${
                  w.isCurrent ? 'border-2 border-[#F97316] shadow-md' : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                {/* Week Summary Sub-bar */}
                <div className="bg-slate-50 dark:bg-[#1E293B] px-4 py-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between text-xs tabular-nums gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#111827] dark:text-white">{w.weekNum}</span>
                    <span className="text-slate-400">•</span>
                    <span className="text-slate-600 dark:text-slate-300">{w.name}</span>
                  </div>
                  <div className="flex items-center gap-3 text-slate-700 dark:text-slate-300">
                    <span>Dist: <strong className="text-[#111827] dark:text-white">{w.dist}</strong></span>
                    <span>{L('Tempo:', 'Time:', 'Tiempo:')} <strong className="text-[#111827] dark:text-white">{w.time}</strong></span>
                    <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${w.tssColor}`}>
                      {w.tss}
                    </span>
                  </div>
                </div>

                {/* 7 Days Row */}
                <div className="grid grid-cols-7 divide-x divide-slate-200 dark:divide-slate-800 min-h-[95px]">
                  {w.days.map((d) => (
                    <div
                      key={d.dateStr}
                      className={`p-2 flex flex-col justify-between ${
                        d.isToday
                          ? 'bg-orange-50/40 dark:bg-orange-500/10 ring-2 ring-inset ring-[#F97316]'
                          : d.isOtherMonth
                          ? 'bg-slate-50/40 dark:bg-[#0B1120]/50 text-slate-300 dark:text-slate-600'
                          : 'bg-white dark:bg-[#111827]'
                      }`}
                    >
                      <div className="flex justify-between items-center mb-1">
                        <span className={`text-xs font-bold tabular-nums ${
                          d.isToday
                            ? 'bg-[#111827] dark:bg-[#F97316] text-[#F97316] dark:text-white px-1.5 py-0.5 rounded'
                            : d.isOtherMonth
                              ? 'text-slate-300 dark:text-slate-600'
                              : 'text-slate-700 dark:text-slate-200'
                        }`}>
                          {d.day}
                        </span>
                        {d.isToday && (
                          <span className="text-[9px] font-bold text-[#C2410C] dark:text-orange-400">{t('monthly.todayBadge')}</span>
                        )}
                      </div>

                      {/* Workouts Inside Day */}
                      <div className="space-y-1">
                        {d.workouts && d.workouts.map((wk, wkIdx) => (
                          <div
                            key={wk.id || wkIdx}
                            onClick={() => onSelectWorkout(wk)}
                            className={`text-[10px] p-1.5 rounded-lg cursor-pointer border leading-tight ${
                              wk.color === 'lime'
                                ? 'bg-lime-50 dark:bg-emerald-950/60 border-lime-200 dark:border-emerald-800/80 text-lime-900 dark:text-emerald-200 font-semibold hover:bg-lime-100 dark:hover:bg-emerald-900/60'
                                : wk.color === 'coral'
                                ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800/80 text-rose-900 dark:text-rose-200 font-semibold hover:bg-rose-100 dark:hover:bg-rose-900/60'
                                : wk.color === 'cyan'
                                ? 'bg-cyan-50 dark:bg-cyan-950/60 border-cyan-200 dark:border-cyan-800/80 text-cyan-900 dark:text-cyan-200 font-semibold hover:bg-cyan-100 dark:hover:bg-cyan-900/60'
                                : wk.color === 'amber'
                                ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/80 text-amber-900 dark:text-amber-200 font-semibold hover:bg-amber-100 dark:hover:bg-amber-900/60'
                                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <div className="font-semibold truncate">{wk.title}</div>
                            {wk.dist && <div className="text-[9px] opacity-80 tabular-nums">{wk.dist}</div>}
                          </div>
                        ))}
                        {d.total && (
                          <div className="text-[9px] tabular-nums text-slate-500 dark:text-slate-400 font-semibold pt-1 border-t border-slate-100 dark:border-slate-800">
                            {d.total}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
            </div>
          </div>
        </div>

        {/* Right Sidebar: Target Goal & Volume Goals (Cols 10 to 12) */}
        <div className="lg:col-span-3 space-y-4 font-sans">

          {/* Target Goal Event Card */}
          <div className="bg-[#111827] text-white rounded-2xl p-4 sm:p-5 shadow-xs relative overflow-hidden">
            <div className="flex items-center justify-between text-xs text-[#F97316] mb-2">
              <span className="font-bold uppercase tracking-wider">{t('monthly.targetEvent')}</span>
              <Target className="w-4 h-4 text-[#F97316]" />
            </div>

            <h3 className="text-lg sm:text-xl font-bold font-['Outfit'] text-white">
              {primaryGoal.title}
            </h3>
            <p className="text-xs text-slate-400 mb-3">{primaryGoal.subtitle}</p>
            {primaryGoal.goalTargetValue && (
              <div className="mb-3 bg-[#1F2937] border border-[#F97316]/40 rounded-xl px-2.5 py-1.5 text-[11px] tabular-nums flex items-center justify-between">
                <span className="text-[#FB923C] font-semibold">Meta: {primaryGoal.goalTargetValue}</span>
                {primaryGoal.currentBaselineValue && (
                  <span className="text-slate-400">Base: {primaryGoal.currentBaselineValue}</span>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 mb-4 text-center tabular-nums">
              <div className="bg-[#1F2937] p-3 rounded-xl border border-slate-700">
                <div className="text-2xl sm:text-3xl font-extrabold font-['Outfit'] text-[#F97316]">
                  {primaryGoal.daysRemaining}
                </div>
                <div className="text-[10px] text-slate-400 font-semibold uppercase">{t('monthly.days')}</div>
              </div>
              <div className="bg-[#1F2937] p-3 rounded-xl border border-slate-700">
                <div className="text-2xl sm:text-3xl font-extrabold font-['Outfit'] text-white">
                  {String(primaryGoal.weeksRemaining).padStart(2, '0')}
                </div>
                <div className="text-[10px] text-slate-400 font-semibold uppercase">{t('monthly.weeks')}</div>
              </div>
            </div>

            {calendarData?.macrocycleTimeline?.phases?.length > 0 ? (
              <div className="bg-[#1F2937]/70 border border-slate-700 rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowMacrocycle((prev) => !prev)}
                  aria-expanded={showMacrocycle}
                  className="w-full p-2.5 text-left text-xs text-slate-300 flex items-center justify-between gap-2 hover:bg-slate-800/60 transition cursor-pointer select-none [-webkit-tap-highlight-color:transparent]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Activity className="w-4 h-4 text-[#06B6D4] shrink-0" />
                    <span className="truncate">
                      {t('monthly.currentPhase')} <strong className="text-white">{primaryGoal.currentPhase}</strong>
                    </span>
                  </div>
                  <GoogleIcon name="expand_more" className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${showMacrocycle ? 'rotate-180 text-[#F97316]' : ''}`} />
                </button>

                {showMacrocycle && (
                  <div className="px-2.5 pb-2.5 pt-2 border-t border-slate-700/80 space-y-2 animate-fade-in">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-semibold">
                      <span className="uppercase tracking-wider text-[#FB923C]">
                        {calendarData.macrocycleTimeline.modelLabel}
                      </span>
                      <span className="text-slate-400 tabular-nums">
                        {t('monthly.macrocycleWeeks', { count: calendarData.macrocycleTimeline.totalWeeks })}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {calendarData.macrocycleTimeline.phases.map((ph) => (
                        <div
                          key={ph.key}
                          className={`rounded-lg border px-2.5 py-1.5 text-[11px] transition ${
                            ph.active
                              ? 'bg-[#F97316]/15 border-[#F97316] text-white'
                              : 'bg-[#111827]/60 border-slate-700/80 text-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 font-bold uppercase text-[10px]">
                            <span className="truncate">{ph.label}</span>
                            <span className={`shrink-0 tabular-nums ${ph.active ? 'text-[#FB923C]' : 'text-slate-400'}`}>
                              S{ph.startWeek}–S{ph.endWeek}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-300/90 mt-0.5 leading-snug">
                            {ph.focus}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-[#1F2937]/70 border border-slate-700 rounded-xl p-2.5 text-xs text-slate-300 flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#06B6D4] shrink-0" />
                <span>{t('monthly.currentPhase')} <strong className="text-white">{primaryGoal.currentPhase}</strong></span>
              </div>
            )}

            {primaryGoal?.id && onOpenEventReplan && (
              <button
                type="button"
                onClick={() => onOpenEventReplan(primaryGoal)}
                className="w-full min-h-[42px] mt-3 bg-[#1F2937] hover:bg-slate-800 border border-[#F97316]/60 text-[#FB923C] font-semibold font-['Outfit'] text-xs py-2.5 px-4 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {t('monthly.replanBtn')}
              </button>
            )}

            {onOpenEventPlanner && (
              <button
                type="button"
                onClick={onOpenEventPlanner}
                className="w-full min-h-[42px] mt-2 bg-[#F97316] hover:bg-[#EA580C] text-white font-semibold font-['Outfit'] text-xs py-2.5 px-4 rounded-xl transition cursor-pointer"
              >
                {t('monthly.createEventBtn')}
              </button>
            )}
          </div>

          {/* Metas de Volume (Selected Month) */}
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4 tabular-nums">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <h4 className="font-bold text-sm text-[#111827] dark:text-white font-['Outfit']">
                {t('monthly.volumeGoals')}
              </h4>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase">
                {monthsFull[currentMonth - 1]}
              </span>
            </div>

            {/* Ciclismo */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">{t('monthly.cycling')}</span>
                <span className="font-bold text-slate-900 dark:text-white">{monthlyStats.cyclingKm.toFixed(1)} / {cycTarget} km</span>
              </div>
              <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-[#06B6D4] rounded-full" style={{ width: `${Math.min(100, (monthlyStats.cyclingKm / cycTarget) * 100)}%` }} />
              </div>
              <div className="flex justify-between text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                <span className="text-cyan-700 dark:text-cyan-400 font-semibold">{t('monthly.achieved', { pct: ((monthlyStats.cyclingKm / cycTarget) * 100).toFixed(1) })}</span>
                <span>{t('monthly.remainingKm', { km: Math.max(0, cycTarget - monthlyStats.cyclingKm).toFixed(1) })}</span>
              </div>
            </div>

            {/* Corrida */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">{t('monthly.running')}</span>
                <span className="font-bold text-slate-900 dark:text-white">{monthlyStats.runningKm.toFixed(1)} / {runTarget} km</span>
              </div>
              <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-[#F43F5E] rounded-full" style={{ width: `${Math.min(100, (monthlyStats.runningKm / runTarget) * 100)}%` }} />
              </div>
              <div className="flex justify-between text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                <span className="text-rose-700 dark:text-rose-400 font-semibold">{t('monthly.achieved', { pct: ((monthlyStats.runningKm / runTarget) * 100).toFixed(1) })}</span>
                <span>{t('monthly.remainingKm', { km: Math.max(0, runTarget - monthlyStats.runningKm).toFixed(1) })}</span>
              </div>
            </div>

            {/* Natação */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">{t('monthly.swimming')}</span>
                <span className="font-bold text-slate-900 dark:text-white">{monthlyStats.swimmingKm.toFixed(1)} / {swimTarget} km</span>
              </div>
              <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${Math.min(100, (monthlyStats.swimmingKm / swimTarget) * 100)}%` }} />
              </div>
              <div className="flex justify-between text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">{t('monthly.achieved', { pct: ((monthlyStats.swimmingKm / swimTarget) * 100).toFixed(1) })}</span>
                <span>{t('monthly.remainingKm', { km: Math.max(0, swimTarget - monthlyStats.swimmingKm).toFixed(1) })}</span>
              </div>
            </div>

            {/* Fortalecimento */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">{t('monthly.strength')}</span>
                <span className="font-bold text-slate-900 dark:text-white">{monthlyStats.strengthCount} / {strTarget}</span>
              </div>
              <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-[#F59E0B] rounded-full" style={{ width: `${Math.min(100, (monthlyStats.strengthCount / strTarget) * 100)}%` }} />
              </div>
              <div className="flex justify-between text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                <span className="text-amber-700 dark:text-amber-400 font-semibold">{t('monthly.achieved', { pct: ((monthlyStats.strengthCount / strTarget) * 100).toFixed(1) })}</span>
                <span>{t('monthly.remainingSessions', { count: Math.max(0, strTarget - monthlyStats.strengthCount) })}</span>
              </div>
            </div>
          </div>

          {/* Insights da Periodização Inteligente */}
          <div className="bg-[#F4F6F9] dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-4.5 shadow-xs space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#111827] dark:text-white uppercase tracking-wide">
              <Sparkles className="w-4 h-4 text-[#F97316]" />
              {t('monthly.insightsTitle')}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              &ldquo;{L(
                `Volume consistente em ${monthsFull[currentMonth - 1]} (${monthlyStats.totalVolumeKm.toFixed(1)} km acumulados). Os blocos semanais mantêm progressão controlada para o objetivo principal.`,
                `Steady volume in ${monthsFull[currentMonth - 1]} (${monthlyStats.totalVolumeKm.toFixed(1)} km logged). Weekly blocks keep controlled progression toward your primary goal.`,
                `Volumen constante en ${monthsFull[currentMonth - 1]} (${monthlyStats.totalVolumeKm.toFixed(1)} km acumulados). Los bloques semanales mantienen progresión controlada hacia el objetivo principal.`
              )}&rdquo;
            </p>
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800">
              <span>{L('Motor de Periodização', 'Periodization Engine', 'Motor de Periodización')}</span>
              <span className="text-[#C2410C] dark:text-orange-400 font-semibold">{L('Auto-calibrado', 'Auto-calibrated', 'Autocalibrado')} • {todayLabel}</span>
            </div>
          </div>

          {/* Monthly Metric KPI Cards (Bottom-right sidebar on web, bottom on mobile) */}
          <div className="grid grid-cols-2 gap-2.5 font-sans tabular-nums">
            {/* Volume Total Mês */}
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-3 shadow-xs flex flex-col justify-between min-w-0">
              <div className="flex items-start justify-between gap-1 text-[10px] leading-tight text-slate-500 dark:text-slate-400 mb-1.5">
                <span className="font-semibold uppercase tracking-wider">{t('monthly.monthlyVolume')}</span>
                <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              </div>
              <div className="text-lg xl:text-xl font-bold font-['Outfit'] tracking-tight text-[#111827] dark:text-white mb-2">
                {monthlyStats.totalVolumeKm.toFixed(1)} <span className="text-xs font-semibold text-slate-400">km</span>
              </div>
              <div>
                <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mb-1.5">
                  <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${monthlyStats.volumePct}%` }} />
                </div>
                <div className="flex items-center justify-between gap-1 text-[10px] xl:text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="truncate">{t('monthly.targetKm', { km: monthlyStats.targetKm })}</span>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">{monthlyStats.volumePct}%</span>
                </div>
              </div>
            </div>

            {/* Duração Acumulada */}
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-3 shadow-xs flex flex-col justify-between min-w-0">
              <div className="flex items-start justify-between gap-1 text-[10px] leading-tight text-slate-500 dark:text-slate-400 mb-1.5">
                <span className="font-semibold uppercase tracking-wider">{t('monthly.timeTrained')}</span>
                <Clock className="w-3.5 h-3.5 text-[#06B6D4] shrink-0" />
              </div>
              <div className="text-lg xl:text-xl font-bold font-['Outfit'] tracking-tight text-[#111827] dark:text-white mb-2">
                {monthlyStats.totalDurationFormatted}
              </div>
              <div>
                <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mb-1.5">
                  <div className="h-full bg-[#06B6D4] rounded-full" style={{ width: `${monthlyStats.durationPct}%` }} />
                </div>
                <div className="flex items-center justify-between gap-1 text-[10px] xl:text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="truncate">{t('monthly.plannedTime', { time: monthlyStats.plannedDurationFormatted })}</span>
                  <span className="font-semibold text-[#06B6D4] shrink-0">{monthlyStats.durationPct}%</span>
                </div>
              </div>
            </div>

            {/* TSS Acumulado */}
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-3 shadow-xs flex flex-col justify-between min-w-0">
              <div className="flex items-start justify-between gap-1 text-[10px] leading-tight text-slate-500 dark:text-slate-400 mb-1.5">
                <span className="font-semibold uppercase tracking-wider">{t('monthly.loadTss')}</span>
                <Zap className="w-3.5 h-3.5 text-[#F43F5E] shrink-0" />
              </div>
              <div className="text-lg xl:text-xl font-bold font-['Outfit'] tracking-tight text-[#111827] dark:text-white mb-2">
                {monthlyStats.totalTss.toLocaleString('pt-BR')} <span className="text-xs font-semibold text-slate-400">pts</span>
              </div>
              <div className="flex flex-col justify-between gap-1 text-[10px] xl:text-[11px] text-slate-500 dark:text-slate-400 min-w-0">
                <span className="truncate">{t('monthly.forecastTss', { tss: monthlyStats.targetTss.toLocaleString('pt-BR') })}</span>
                {(() => {
                  const badgeCls = monthlyStats.acwrStatus === 'OPTIMAL'
                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                    : monthlyStats.acwrStatus === 'WARNING'
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                      : monthlyStats.acwrStatus === 'HIGH_RISK'
                        ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300'
                        : monthlyStats.acwrStatus === 'UNDERTRAINING'
                          ? 'bg-sky-100 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300'
                          : monthlyStats.acwrStatus === 'CALIBRATING'
                            ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300';
                  const statusLabel = t(`monthly.acwrStatus.${monthlyStats.acwrStatus}`) || t('monthly.optimalZone');
                  const pillText = monthlyStats.acwrStatus === 'CALIBRATING' || monthlyStats.acwrStatus === 'NO_DATA'
                    ? statusLabel
                    : `${t('monthly.acwrLabel')} ${monthlyStats.acwrRatio.toFixed(2)} • ${statusLabel}`;
                  return (
                    <span className={`${badgeCls} font-semibold px-1.5 py-0.5 rounded-md text-[10px] self-start max-w-full truncate`}>
                      {pillText}
                    </span>
                  );
                })()}
              </div>
            </div>

            {/* Carga Semanal Média */}
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-3 shadow-xs flex flex-col justify-between min-w-0">
              <div className="flex items-start justify-between gap-1 text-[10px] leading-tight text-slate-500 dark:text-slate-400 mb-1.5">
                <span className="font-semibold uppercase tracking-wider">{t('monthly.weeklyLoad')}</span>
                <div className="flex items-center gap-1 shrink-0">
                  <LoadMetricsInfoButton
                    compact
                    atl={monthlyStats.fatigueAtl}
                    ctl={monthlyStats.fitnessCtl}
                    tsb={monthlyStats.formTsb}
                    acwrRatio={monthlyStats.acwrRatio}
                    acwrStatus={monthlyStats.acwrStatus}
                  />
                  <Activity className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
                </div>
              </div>
              <div className="text-lg xl:text-xl font-bold font-['Outfit'] tracking-tight text-[#111827] dark:text-white mb-2">
                {monthlyStats.avgWeeklyTss} <span className="text-xs font-semibold text-slate-400">{t('monthly.tssPerWeek')}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-0.5 text-[10px] xl:text-[11px] text-slate-500 dark:text-slate-400">
                <span>{t('monthly.fatigueAtl')} <strong className="font-semibold text-slate-800 dark:text-slate-200">{monthlyStats.fatigueAtl}</strong></span>
                <span>{t('monthly.fitnessCtl')} <strong className="font-semibold text-slate-800 dark:text-slate-200">{monthlyStats.fitnessCtl}</strong></span>
                <span className={`font-semibold ${monthlyStats.formTsb < -15 ? 'text-rose-600 dark:text-rose-400' : (monthlyStats.formTsb >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400')}`}>
                  {t('monthly.formTsb')} {monthlyStats.formTsb >= 0 ? `+${monthlyStats.formTsb}` : monthlyStats.formTsb}
                </span>
              </div>
            </div>
          </div>

        </div>
      </div>

    </div>
  );
}
