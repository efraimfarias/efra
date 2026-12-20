import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Clock,
  Zap,
  TrendingUp,
  Target,
  Sparkles,
  Activity,
  RefreshCw
} from './GoogleIcon';
import CalendarControlBar, { CalendarPeriodBar } from './CalendarControlBar';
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
  const { t, monthsFull, monthsShort, weekdaysShort } = useI18n();
  const today = useMemo(() => new Date(), []);
  const todayStr = useMemo(() => formatIsoDate(today), [today]);

  const [currentMonth, setCurrentMonth] = useState(() => new Date().getMonth() + 1);
  const [currentYear, setCurrentYear] = useState(() => new Date().getFullYear());
  const [activeFilter, setActiveFilter] = useState('TODOS');
  const [calendarData, setCalendarData] = useState(null);
  const [loading, setLoading] = useState(true);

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
          isOtherMonth,
          isToday,
          workouts: dayWorkouts,
          total: dayWorkouts.length > 1 ? `Total: ${dayTotalDist.toFixed(1)} km • ${formatDuration(dayTotalMins)}` : null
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
            ? 'bg-lime-100 text-lime-800 border-lime-300'
            : 'bg-slate-100 text-slate-800 border-slate-300',
        isCurrent: hasToday,
        days: weekDays
      });
    }

    return builtWeeks;
  }, [currentYear, currentMonth, workouts, activeFilter, todayStr, t]);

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
        title: 'Nenhum Evento Cadastrado',
        subtitle: 'Crie sua próxima meta com o Treinador IA',
        daysRemaining: '--',
        weeksRemaining: '--',
        currentPhase: 'Sem ciclo ativo',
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
    <div className="max-w-[1720px] mx-auto px-3 sm:px-6 py-3 sm:py-5 space-y-2.5 sm:space-y-4">

      {/* 1. Event Loading Bar */}
      <CalendarControlBar
        athleteId={athleteId}
        refreshTrigger={refreshTrigger}
        onOpenEventPlanner={onOpenEventPlanner}
        onOpenEventReplan={onOpenEventReplan}
      />

      {/* 2. Top Monthly Metric KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Volume Total Mês */}
        <div className="kinetic-card p-3.5 sm:p-5 bg-white border border-slate-200">
          <div className="flex items-center justify-between text-xs font-['IBM_Plex_Mono'] text-slate-500 mb-2">
            <span className="font-bold uppercase tracking-wider">{t('monthly.monthlyVolume')}</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-['IBM_Plex_Mono'] text-[#111827] mb-2">
            {monthlyStats.totalVolumeKm.toFixed(1)} <span className="text-sm font-semibold text-slate-400">km</span>
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mb-1.5">
            <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${monthlyStats.volumePct}%` }}></div>
          </div>
          <div className="flex justify-between text-[11px] font-['IBM_Plex_Mono'] text-slate-500">
            <span>{t('monthly.targetKm', { km: monthlyStats.targetKm })}</span>
            <span className="font-bold text-emerald-700">{monthlyStats.volumePct}%</span>
          </div>
        </div>

        {/* Duração Acumulada */}
        <div className="kinetic-card p-5 bg-white border border-slate-200">
          <div className="flex items-center justify-between text-xs font-['IBM_Plex_Mono'] text-slate-500 mb-2">
            <span className="font-bold uppercase tracking-wider">{t('monthly.timeTrained')}</span>
            <Clock className="w-4 h-4 text-[#06B6D4]" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-['IBM_Plex_Mono'] text-[#111827] mb-2">
            {monthlyStats.totalDurationFormatted}
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mb-1.5">
            <div className="h-full bg-[#06B6D4] rounded-full" style={{ width: `${monthlyStats.durationPct}%` }}></div>
          </div>
          <div className="flex justify-between text-[11px] font-['IBM_Plex_Mono'] text-slate-500">
            <span>{t('monthly.plannedTime')}</span>
            <span className="font-bold text-[#06B6D4]">{monthlyStats.durationPct}%</span>
          </div>
        </div>

        {/* TSS Acumulado */}
        <div className="kinetic-card p-5 bg-white border border-slate-200">
          <div className="flex items-center justify-between text-xs font-['IBM_Plex_Mono'] text-slate-500 mb-2">
            <span className="font-bold uppercase tracking-wider">{t('monthly.loadTss')}</span>
            <Zap className="w-4 h-4 text-[#F43F5E]" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-['IBM_Plex_Mono'] text-[#111827] mb-2">
            {monthlyStats.totalTss.toLocaleString('pt-BR')} <span className="text-sm font-semibold text-slate-400">pts</span>
          </div>
          <div className="flex items-center justify-between text-[11px] font-['IBM_Plex_Mono'] text-slate-500 gap-1">
            <span>{t('monthly.forecastTss', { tss: monthlyStats.targetTss.toLocaleString('pt-BR') })}</span>
            {(() => {
              const badgeCls = monthlyStats.acwrStatus === 'OPTIMAL'
                ? 'bg-emerald-100 text-emerald-800'
                : monthlyStats.acwrStatus === 'WARNING'
                  ? 'bg-amber-100 text-amber-800'
                  : monthlyStats.acwrStatus === 'HIGH_RISK'
                    ? 'bg-rose-100 text-rose-800'
                    : monthlyStats.acwrStatus === 'UNDERTRAINING'
                      ? 'bg-sky-100 text-sky-800'
                      : 'bg-slate-100 text-slate-600';
              const statusLabel = t(`monthly.acwrStatus.${monthlyStats.acwrStatus}`) || t('monthly.optimalZone');
              return (
                <span className={`${badgeCls} font-bold px-1.5 py-0.5 rounded text-[10px] whitespace-nowrap`}>
                  {t('monthly.acwrLabel')} {monthlyStats.acwrRatio.toFixed(2)} • {statusLabel}
                </span>
              );
            })()}
          </div>
        </div>

        {/* Carga Semanal Média */}
        <div className="kinetic-card p-5 bg-white border border-slate-200">
          <div className="flex items-center justify-between text-xs font-['IBM_Plex_Mono'] text-slate-500 mb-2">
            <span className="font-bold uppercase tracking-wider">{t('monthly.weeklyLoad')}</span>
            <Activity className="w-4 h-4 text-[#F97316]" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-['IBM_Plex_Mono'] text-[#111827] mb-2">
            {monthlyStats.avgWeeklyTss} <span className="text-sm font-semibold text-slate-400">{t('monthly.tssPerWeek')}</span>
          </div>
          <div className="flex items-center justify-between text-[11px] font-['IBM_Plex_Mono'] text-slate-500 gap-1.5">
            <span>{t('monthly.fatigueAtl')} <strong className="text-slate-800">{monthlyStats.fatigueAtl}</strong></span>
            <span>{t('monthly.fitnessCtl')} <strong className="text-slate-800">{monthlyStats.fitnessCtl}</strong></span>
            <span className={`font-bold ${monthlyStats.formTsb < -15 ? 'text-rose-600' : (monthlyStats.formTsb >= 0 ? 'text-emerald-700' : 'text-amber-700')}`}>
              {t('monthly.formTsb')} {monthlyStats.formTsb >= 0 ? `+${monthlyStats.formTsb}` : monthlyStats.formTsb}
            </span>
          </div>
        </div>
      </div>

      {/* Macrocycle / Mesocycle Timeline */}
      {calendarData?.macrocycleTimeline?.phases?.length > 0 && (
        <div className="kinetic-card p-3.5 sm:p-4 bg-white border border-slate-200 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-['IBM_Plex_Mono']">
            <div className="flex items-center gap-2">
              <span className="font-bold uppercase tracking-wider text-slate-700">
                {t('monthly.macrocycleTitle')}
              </span>
              <span className="bg-orange-100 text-[#C2410C] font-bold px-2 py-0.5 rounded text-[10px]">
                {calendarData.macrocycleTimeline.modelLabel}
              </span>
            </div>
            <span className="text-[11px] text-slate-500">
              {t('monthly.macrocycleWeeks', { count: calendarData.macrocycleTimeline.totalWeeks })}
            </span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {calendarData.macrocycleTimeline.phases.map((ph) => {
              const cls = ph.key === 'BASE'
                ? 'bg-sky-50 border-sky-200 text-sky-900'
                : ph.key === 'SPECIFIC'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : ph.key === 'TAPER'
                    ? 'bg-orange-50 border-orange-300 text-orange-950'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-900';
              return (
                <div
                  key={ph.key}
                  className={`rounded-xl border px-3 py-2 transition-all ${cls} ${ph.active ? 'ring-2 ring-[#F97316]/60 shadow-xs' : 'opacity-85'}`}
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] font-['IBM_Plex_Mono'] font-bold uppercase">
                    <span>{ph.label}</span>
                    <span>S{ph.startWeek}–S{ph.endWeek}</span>
                  </div>
                  <div className="text-[11px] opacity-85 mt-0.5 truncate" title={ph.focus}>
                    {ph.focus}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Monthly Grid & Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

        {/* Monthly Calendar Matrix (Cols 1 to 9) */}
        <div className="lg:col-span-9 flex flex-col rounded-xl border border-slate-200 overflow-hidden bg-white shadow-xs">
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
          <div className="md:hidden p-2.5 space-y-3 bg-slate-50/40">
            {loading ? (
              <div className="p-8 bg-white rounded-xl border border-slate-200 text-center text-xs text-slate-500 font-['IBM_Plex_Mono']">
                {t('monthly.loadingMonth', { month: monthTitle })}
              </div>
            ) : (
              weeks.map((w, idx) => {
                const daysWithWorkouts = w.days.filter(d => d.workouts && d.workouts.length > 0);
                return (
                  <div
                    key={idx}
                    className={`bg-white rounded-xl border overflow-hidden shadow-2xs ${
                      w.isCurrent ? 'border-2 border-[#F97316]' : 'border-slate-200'
                    }`}
                  >
                    <div className="bg-[#111827] text-white px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="font-['Outfit'] font-bold">
                        {w.weekNum} <span className="text-slate-400 font-normal">• {w.name}</span>
                      </div>
                      <span className="font-['IBM_Plex_Mono'] text-[11px] font-bold text-[#FB923C]">
                        {w.dist}
                      </span>
                    </div>

                    {daysWithWorkouts.length === 0 ? (
                      <div className="p-3 text-xs text-slate-400 font-['IBM_Plex_Mono']">
                        Sem sessões programadas nesta semana.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {daysWithWorkouts.map((d) => (
                          <div
                            key={d.dateStr}
                            className={`p-3 space-y-2 ${d.isToday ? 'bg-orange-50/40' : ''}`}
                          >
                            <div className="flex items-center justify-between text-xs font-['IBM_Plex_Mono']">
                              <span className={`font-bold ${d.isToday ? 'text-[#EA580C]' : 'text-slate-700'}`}>
                                Dia {d.day} {d.isToday ? '• HOJE' : ''}
                              </span>
                              {d.total && <span className="text-[11px] text-slate-500 font-semibold">{d.total}</span>}
                            </div>
                            <div className="space-y-1.5">
                              {d.workouts.map((wk, wkIdx) => (
                                <div
                                  key={wk.id || wkIdx}
                                  onClick={() => onSelectWorkout(wk)}
                                  className={`p-2.5 rounded-lg border cursor-pointer flex items-center justify-between gap-2 ${
                                    wk.color === 'lime'
                                      ? 'bg-lime-50 border-lime-200 text-lime-950'
                                      : wk.color === 'coral'
                                      ? 'bg-rose-50 border-rose-200 text-rose-950'
                                      : wk.color === 'cyan'
                                      ? 'bg-cyan-50 border-cyan-200 text-cyan-950'
                                      : wk.color === 'amber'
                                      ? 'bg-amber-50 border-amber-200 text-amber-950'
                                      : 'bg-slate-50 border-slate-200 text-slate-800'
                                  }`}
                                >
                                  <span className="font-['Outfit'] font-bold text-xs leading-snug">{wk.title}</span>
                                  {wk.dist && (
                                    <span className="font-['IBM_Plex_Mono'] text-[11px] font-bold shrink-0">{wk.dist}</span>
                                  )}
                                </div>
                              ))}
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
          <div className="hidden md:block overflow-x-auto p-2.5 pb-2 bg-slate-50/40">
            <div className="min-w-[680px] space-y-4">
              {/* Days of week header */}
              <div className="bg-[#111827] text-white rounded-t-xl grid grid-cols-7 text-center font-['IBM_Plex_Mono'] text-xs font-bold py-2.5">
                {weekdaysShort.map((wd) => (
                  <div key={wd}>{wd}</div>
                ))}
              </div>

          {loading ? (
            <div className="p-10 bg-white rounded-xl border border-slate-200 text-center text-slate-500 font-['IBM_Plex_Mono']">
              {t('monthly.loadingMonth', { month: monthTitle })}
            </div>
          ) : (
            weeks.map((w, idx) => (
              <div
                key={idx}
                className={`kinetic-card bg-white rounded-xl border overflow-hidden ${
                  w.isCurrent ? 'border-2 border-[#F97316] shadow-md' : 'border-slate-200'
                }`}
              >
                {/* Week Summary Sub-bar */}
                <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 flex flex-wrap items-center justify-between text-xs font-['IBM_Plex_Mono'] gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#111827]">{w.weekNum}</span>
                    <span className="text-slate-400">•</span>
                    <span className="text-slate-600">{w.name}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span>Dist: <strong>{w.dist}</strong></span>
                    <span>Tempo: <strong>{w.time}</strong></span>
                    <span className={`px-2 py-0.5 rounded text-[11px] ${w.tssColor}`}>
                      {w.tss}
                    </span>
                  </div>
                </div>

                {/* 7 Days Row */}
                <div className="grid grid-cols-7 divide-x divide-slate-200 min-h-[95px]">
                  {w.days.map((d) => (
                    <div
                      key={d.dateStr}
                      className={`p-2 flex flex-col justify-between ${
                        d.isToday
                          ? 'bg-orange-50/40 ring-2 ring-inset ring-[#F97316]'
                          : d.isOtherMonth
                          ? 'bg-slate-50/40 text-slate-300'
                          : 'bg-white'
                      }`}
                    >
                      <div className="flex justify-between items-center mb-1">
                        <span className={`text-xs font-extrabold font-['IBM_Plex_Mono'] ${
                          d.isToday
                            ? 'bg-[#111827] text-[#F97316] px-1.5 py-0.5 rounded'
                            : d.isOtherMonth
                              ? 'text-slate-300'
                              : 'text-slate-700'
                        }`}>
                          {d.day}
                        </span>
                        {d.isToday && (
                          <span className="text-[9px] font-['IBM_Plex_Mono'] font-bold text-[#C2410C]">HOJE</span>
                        )}
                      </div>

                      {/* Workouts Inside Day */}
                      <div className="space-y-1">
                        {d.workouts && d.workouts.map((wk, wkIdx) => (
                          <div
                            key={wk.id || wkIdx}
                            onClick={() => onSelectWorkout(wk)}
                            className={`text-[10px] p-1 rounded font-['IBM_Plex_Mono'] cursor-pointer border leading-tight ${
                              wk.color === 'lime'
                                ? 'bg-lime-50 border-lime-200 text-lime-900 font-bold hover:bg-lime-100'
                                : wk.color === 'coral'
                                ? 'bg-rose-50 border-rose-200 text-rose-900 font-bold hover:bg-rose-100'
                                : wk.color === 'cyan'
                                ? 'bg-cyan-50 border-cyan-200 text-cyan-900 font-bold hover:bg-cyan-100'
                                : wk.color === 'amber'
                                ? 'bg-amber-50 border-amber-200 text-amber-900 font-bold hover:bg-amber-100'
                                : 'bg-slate-50 border-slate-200 text-slate-600'
                            }`}
                          >
                            <div className="font-semibold truncate">{wk.title}</div>
                            {wk.dist && <div className="text-[9px] opacity-80">{wk.dist}</div>}
                          </div>
                        ))}
                        {d.total && (
                          <div className="text-[9px] font-['IBM_Plex_Mono'] text-slate-500 font-bold pt-1 border-t border-slate-100">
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

        {/* Right Sidebar: Target Goal Ironman 70.3 & Volume Goals (Cols 10 to 12) */}
        <div className="lg:col-span-3 space-y-4">

          {/* Target Goal Event Card */}
          <div className="kinetic-card p-5 bg-[#111827] text-white rounded-xl relative overflow-hidden">
            <div className="flex items-center justify-between text-xs font-['IBM_Plex_Mono'] text-[#F97316] mb-2">
              <span className="font-bold tracking-wider">{t('monthly.targetEvent')}</span>
              <Target className="w-4 h-4 text-[#F97316]" />
            </div>

            <h3 className="text-xl font-bold font-['Outfit'] text-white">
              {primaryGoal.title}
            </h3>
            <p className="text-xs text-slate-400 mb-3">{primaryGoal.subtitle}</p>
            {primaryGoal.goalTargetValue && (
              <div className="mb-3 bg-[#1F2937] border border-[#F97316]/40 rounded-lg px-2.5 py-1.5 text-[11px] font-['IBM_Plex_Mono'] flex items-center justify-between">
                <span className="text-[#FB923C] font-bold">Meta: {primaryGoal.goalTargetValue}</span>
                {primaryGoal.currentBaselineValue && (
                  <span className="text-slate-400">Base: {primaryGoal.currentBaselineValue}</span>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 mb-4 text-center">
              <div className="bg-[#1F2937] p-3 rounded-lg border border-slate-700">
                <div className="text-3xl font-black font-['IBM_Plex_Mono'] text-[#F97316]">
                  {primaryGoal.daysRemaining}
                </div>
                <div className="text-[10px] font-['IBM_Plex_Mono'] text-slate-400 font-semibold uppercase">{t('monthly.days')}</div>
              </div>
              <div className="bg-[#1F2937] p-3 rounded-lg border border-slate-700">
                <div className="text-3xl font-black font-['IBM_Plex_Mono'] text-white">
                  {String(primaryGoal.weeksRemaining).padStart(2, '0')}
                </div>
                <div className="text-[10px] font-['IBM_Plex_Mono'] text-slate-400 font-semibold uppercase">{t('monthly.weeks')}</div>
              </div>
            </div>

            <div className="bg-[#1F2937]/70 border border-slate-700 rounded-lg p-2.5 text-xs text-slate-300 flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#06B6D4] shrink-0" />
              <span>{t('monthly.currentPhase')} <strong className="text-white">{primaryGoal.currentPhase}</strong></span>
            </div>

            {primaryGoal?.id && onOpenEventReplan && (
              <button
                type="button"
                onClick={() => onOpenEventReplan(primaryGoal)}
                className="w-full mt-3 bg-[#1F2937] hover:bg-slate-800 border border-[#F97316]/60 text-[#FB923C] font-bold font-['Outfit'] text-xs py-2.5 px-4 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {t('monthly.replanBtn')}
              </button>
            )}

            {onOpenEventPlanner && (
              <button
                type="button"
                onClick={onOpenEventPlanner}
                className="w-full mt-2 bg-[#F97316] hover:bg-[#EA580C] text-white font-bold font-['Outfit'] text-xs py-2.5 px-4 rounded-xl transition cursor-pointer"
              >
                {t('monthly.createEventBtn')}
              </button>
            )}
          </div>

          {/* Metas de Volume (Selected Month) */}
          <div className="kinetic-card p-5 bg-white border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="font-bold text-sm text-[#111827] font-['Outfit']">
                {t('monthly.volumeGoals')}
              </h4>
              <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase">
                {monthsFull[currentMonth - 1].toUpperCase()}
              </span>
            </div>

            {/* Ciclismo */}
            <div>
              <div className="flex justify-between text-xs font-['IBM_Plex_Mono'] mb-1">
                <span className="font-semibold text-slate-700">{t('monthly.cycling')}</span>
                <span className="font-bold text-slate-900">{monthlyStats.cyclingKm.toFixed(1)} / {cycTarget} km</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-[#06B6D4] rounded-full" style={{ width: `${Math.min(100, (monthlyStats.cyclingKm / cycTarget) * 100)}%` }}></div>
              </div>
              <div className="flex justify-between text-[10px] font-['IBM_Plex_Mono'] text-slate-400 mt-1">
                <span className="text-cyan-700 font-bold">{t('monthly.achieved', { pct: ((monthlyStats.cyclingKm / cycTarget) * 100).toFixed(1) })}</span>
                <span>{t('monthly.remainingKm', { km: Math.max(0, cycTarget - monthlyStats.cyclingKm).toFixed(1) })}</span>
              </div>
            </div>

            {/* Corrida */}
            <div>
              <div className="flex justify-between text-xs font-['IBM_Plex_Mono'] mb-1">
                <span className="font-semibold text-slate-700">{t('monthly.running')}</span>
                <span className="font-bold text-slate-900">{monthlyStats.runningKm.toFixed(1)} / {runTarget} km</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-[#F43F5E] rounded-full" style={{ width: `${Math.min(100, (monthlyStats.runningKm / runTarget) * 100)}%` }}></div>
              </div>
              <div className="flex justify-between text-[10px] font-['IBM_Plex_Mono'] text-slate-400 mt-1">
                <span className="text-rose-700 font-bold">{t('monthly.achieved', { pct: ((monthlyStats.runningKm / runTarget) * 100).toFixed(1) })}</span>
                <span>{t('monthly.remainingKm', { km: Math.max(0, runTarget - monthlyStats.runningKm).toFixed(1) })}</span>
              </div>
            </div>

            {/* Natação */}
            <div>
              <div className="flex justify-between text-xs font-['IBM_Plex_Mono'] mb-1">
                <span className="font-semibold text-slate-700">{t('monthly.swimming')}</span>
                <span className="font-bold text-slate-900">{monthlyStats.swimmingKm.toFixed(1)} / {swimTarget} km</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${Math.min(100, (monthlyStats.swimmingKm / swimTarget) * 100)}%` }}></div>
              </div>
              <div className="flex justify-between text-[10px] font-['IBM_Plex_Mono'] text-slate-400 mt-1">
                <span className="text-emerald-700 font-bold">{t('monthly.achieved', { pct: ((monthlyStats.swimmingKm / swimTarget) * 100).toFixed(1) })}</span>
                <span>{t('monthly.remainingKm', { km: Math.max(0, swimTarget - monthlyStats.swimmingKm).toFixed(1) })}</span>
              </div>
            </div>

            {/* Fortalecimento */}
            <div>
              <div className="flex justify-between text-xs font-['IBM_Plex_Mono'] mb-1">
                <span className="font-semibold text-slate-700">{t('monthly.strength')}</span>
                <span className="font-bold text-slate-900">{monthlyStats.strengthCount} / {strTarget}</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-[#F59E0B] rounded-full" style={{ width: `${Math.min(100, (monthlyStats.strengthCount / strTarget) * 100)}%` }}></div>
              </div>
              <div className="flex justify-between text-[10px] font-['IBM_Plex_Mono'] text-slate-400 mt-1">
                <span className="text-amber-700 font-bold">{t('monthly.achieved', { pct: ((monthlyStats.strengthCount / strTarget) * 100).toFixed(1) })}</span>
                <span>{t('monthly.remainingSessions', { count: Math.max(0, strTarget - monthlyStats.strengthCount) })}</span>
              </div>
            </div>
          </div>

          {/* Insights da Periodização Inteligente */}
          <div className="kinetic-card p-4.5 bg-[#F4F6F9] border border-slate-200 space-y-3">
            <div className="flex items-center gap-2 text-xs font-['IBM_Plex_Mono'] font-bold text-[#111827]">
              <Sparkles className="w-4 h-4 text-[#F97316]" />
              INSIGHTS DA PERIODIZAÇÃO INTELIGENTE
            </div>
            <p className="text-xs text-slate-600 leading-relaxed font-['Inter']">
              "Volume consistente em {PT_MONTHS[currentMonth - 1]} ({monthlyStats.totalVolumeKm.toFixed(1)} km acumulados). Os blocos semanais mantêm progressão controlada para o objetivo principal."
            </p>
            <div className="flex items-center justify-between text-[10px] font-['IBM_Plex_Mono'] text-slate-500 pt-2 border-t border-slate-200">
              <span>Motor de Periodização</span>
              <span className="text-[#C2410C] font-bold">Auto-calibrado • {todayLabel}</span>
            </div>
          </div>

        </div>
      </div>

    </div>
  );
}
