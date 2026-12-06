import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Trophy
} from './GoogleIcon';
import { useI18n } from '../i18n/I18nContext';

const FILTER_MODALITY_KEYS = ['TODOS', 'CORRIDA', 'CICLISMO', 'NATAÇÃO', 'FORÇA', 'MULTISPORT'];

const formatIsoDate = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const formatMinutesToHours = (totalMinutes) => {
  const mins = Math.max(0, Math.round(totalMinutes || 0));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
};

const formatKm = (val) => {
  const num = Number(val || 0);
  return Number.isInteger(num) ? `${num}` : num.toFixed(1);
};

/**
 * Shared top control bar for WeeklyCalendarView and MonthlyCalendarView so
 * view switcher, date navigator, Today button, modality filters, and event progress
 * stay in the exact same positions when toggling between Semanal and Mensal.
 */
export default function CalendarControlBar({
  mode,
  onSelectWeekly,
  onSelectMonthly,
  dateLabel,
  onPrev,
  onNext,
  prevTitle,
  nextTitle,
  isCurrentPeriod,
  onToday,
  filterModality,
  onChangeFilterModality,
  athleteId,
  refreshTrigger = 0,
  onOpenEventPlanner,
  onOpenEventReplan
}) {
  const { t } = useI18n();
  const [athleteEvents, setAthleteEvents] = useState([]);
  const [selectedEventIdx, setSelectedEventIdx] = useState(0);
  const [eventsLoaded, setEventsLoaded] = useState(false);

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
    fetchEventProgress();
  }, [fetchEventProgress, refreshTrigger]);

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
  const isWeekly = mode === 'weekly';

  return (
    <div className="bg-white p-3 sm:p-3.5 rounded-xl border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
      {/* Esquerda: Alternância Semanal/Mensal + Navegador de Data + Filtros de Modalidade */}
      <div className="flex-1 min-w-0 space-y-2.5">
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          <div className="flex bg-slate-100 p-0.5 rounded-lg font-['IBM_Plex_Mono'] text-xs font-semibold">
            <button
              type="button"
              onClick={isWeekly ? undefined : onSelectWeekly}
              className={`px-3 py-1.5 rounded-md transition cursor-pointer ${
                isWeekly
                  ? 'bg-[#111827] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('weekly.weekly')}
            </button>
            <button
              type="button"
              onClick={!isWeekly ? undefined : onSelectMonthly}
              className={`px-3 py-1.5 rounded-md transition cursor-pointer ${
                !isWeekly
                  ? 'bg-[#111827] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('weekly.monthly')}
            </button>
          </div>

          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2 py-1 rounded-lg">
            <button
              type="button"
              onClick={onPrev}
              title={prevTitle}
              aria-label={prevTitle}
              className="p-1 hover:bg-slate-200 rounded text-slate-600 transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-['IBM_Plex_Mono'] text-xs font-bold text-slate-800 px-1.5 flex items-center gap-1.5 whitespace-nowrap">
              <CalendarIcon className="w-3.5 h-3.5 text-[#F97316]" />
              {dateLabel}
            </span>
            <button
              type="button"
              onClick={onNext}
              title={nextTitle}
              aria-label={nextTitle}
              className="p-1 hover:bg-slate-200 rounded text-slate-600 transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onToday}
            className={`font-['IBM_Plex_Mono'] font-bold text-xs px-2.5 py-1.5 rounded-md border transition cursor-pointer ${
              isCurrentPeriod
                ? 'bg-orange-50 text-[#EA580C] border-orange-200'
                : 'bg-slate-100 hover:bg-orange-50 text-slate-700 hover:text-[#EA580C] border-slate-200 hover:border-orange-200'
            }`}
          >
            {t('weekly.today')}
          </button>
        </div>

        {/* Modality Filter Chips */}
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 lg:pb-0 text-xs font-medium pt-2 border-t border-slate-100">
          <span className="text-slate-400 font-['IBM_Plex_Mono'] text-[11px] font-bold shrink-0">
            {t('weekly.filterLabel')}
          </span>
          {FILTER_MODALITY_KEYS.map((mod) => (
            <button
              key={mod}
              type="button"
              onClick={() => onChangeFilterModality(mod)}
              className={`px-3 py-1 rounded-full text-xs whitespace-nowrap transition cursor-pointer ${
                filterModality === mod
                  ? 'bg-[#111827] text-[#F97316] font-bold shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t(`weekly.filters.${mod}`)}
            </button>
          ))}
        </div>
      </div>

      {/* Direita: "LOADING" Evolução do Evento */}
      <div className="shrink-0">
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
            ? t('weekly.eventClosed')
            : daysLeft === 0
              ? t('weekly.eventToday')
              : daysLeft === 1
                ? t('weekly.eventOneDay')
                : t('weekly.eventDaysLeft', { count: daysLeft ?? 0 });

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
              title={t('weekly.eventClickHint')}
              className="w-full lg:w-[410px] xl:w-[450px] shrink-0 bg-slate-50/90 hover:bg-orange-50/40 border border-slate-200 hover:border-orange-300 rounded-xl px-3 py-2 transition cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Trophy className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
                  <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold uppercase tracking-wider text-slate-400 shrink-0 hidden sm:inline">
                    {t('weekly.eventLabel')}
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
                        title={t('weekly.prevEvent')}
                        aria-label={t('weekly.prevEvent')}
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
                        title={t('weekly.nextEvent')}
                        aria-label={t('weekly.nextEvent')}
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
                  <strong className="text-slate-700">{completedW}/{totalW}</strong> {t('weekly.workoutsUnit')}
                  {partialW > 0 ? ` • ${partialW} ${t('weekly.partialShort')}` : ''}
                  {missedW > 0 ? ` • ${missedW} ${t('weekly.missedShort')}` : ''}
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
            {t('weekly.createEventPrompt')}
          </button>
        ) : null}
      </div>
    </div>
  );
}
