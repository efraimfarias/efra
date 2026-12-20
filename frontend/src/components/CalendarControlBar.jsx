import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import GoogleIcon, {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Trophy,
  Check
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
 * Barra de alternância Semanal/Mensal, seletor de período (< >) e botão Hoje,
 * acoplada diretamente no topo do card do calendário.
 */
export function CalendarPeriodBar({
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
  onChangeFilterModality
}) {
  const { t } = useI18n();
  const isWeekly = mode === 'weekly';
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef(null);

  useEffect(() => {
    if (!filterOpen) return undefined;
    const handleOutside = (e) => {
      if (filterRef.current && !filterRef.current.contains(e.target)) {
        setFilterOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [filterOpen]);

  const isFiltered = Boolean(onChangeFilterModality && filterModality && filterModality !== 'TODOS');

  return (
    <div className="bg-slate-50/95 border-b border-slate-200 px-3 sm:px-3.5 py-2 flex flex-col sm:flex-row sm:items-center gap-2">
      <div className="flex items-center justify-between gap-2 sm:contents">
        <div className="flex bg-slate-200/75 p-0.5 rounded-lg font-sans text-xs font-semibold sm:order-1">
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

        {/* Hoje + Ícone discreto de Filtro logo à direita */}
        <div className="flex items-center gap-1.5 sm:order-3">
          <button
            type="button"
            onClick={onToday}
            className={`font-sans font-bold text-xs px-3 py-1.5 rounded-lg border transition cursor-pointer ${
              isCurrentPeriod
                ? 'bg-orange-50 text-[#EA580C] border-orange-200'
                : 'bg-white hover:bg-orange-50 text-slate-700 hover:text-[#EA580C] border-slate-200 hover:border-orange-200 shadow-2xs'
            }`}
          >
            {t('weekly.today')}
          </button>

          {onChangeFilterModality && (
            <div ref={filterRef} className="relative">
              <button
                type="button"
                onClick={() => setFilterOpen((prev) => !prev)}
                title={t('weekly.filterLabel')}
                aria-label={t('weekly.filterLabel')}
                aria-expanded={filterOpen}
                style={{ WebkitTapHighlightColor: 'transparent' }}
                className={`h-[30px] px-2 rounded-lg border transition flex items-center gap-1 cursor-pointer select-none ${
                  isFiltered
                    ? 'bg-orange-50 text-[#EA580C] border-orange-200 shadow-2xs'
                    : 'bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-800 border-slate-200 shadow-2xs'
                }`}
              >
                <GoogleIcon name="filter_list" className="w-4 h-4" />
                {isFiltered && (
                  <span className="text-[11px] font-sans font-semibold inline-block lowercase first-letter:uppercase max-w-[78px] truncate">
                    {t(`weekly.filters.${filterModality}`)}
                  </span>
                )}
              </button>

              {filterOpen && (
                <div className="absolute right-0 top-full mt-1.5 z-50 w-44 bg-white border border-slate-200 rounded-xl shadow-xl p-1 font-sans animate-fade-in">
                  <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    {t('weekly.filterLabel')}
                  </div>
                  {FILTER_MODALITY_KEYS.map((mod) => {
                    const active = filterModality === mod;
                    return (
                      <button
                        key={mod}
                        type="button"
                        onClick={() => {
                          onChangeFilterModality(mod);
                          setFilterOpen(false);
                        }}
                        className={`w-full px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 transition cursor-pointer ${
                          active
                            ? 'bg-orange-50 text-[#EA580C] font-semibold'
                            : 'text-slate-700 hover:bg-slate-50 font-medium'
                        }`}
                      >
                        <span className="inline-block lowercase first-letter:uppercase">
                          {t(`weekly.filters.${mod}`)}
                        </span>
                        {active && <Check className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="sm:order-2 flex items-center justify-between sm:justify-start gap-1.5 bg-white border border-slate-200 px-2 py-1 rounded-lg shadow-2xs">
        <button
          type="button"
          onClick={onPrev}
          title={prevTitle}
          aria-label={prevTitle}
          className="p-1.5 sm:p-1 hover:bg-slate-100 rounded text-slate-600 transition cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="font-sans tabular-nums text-xs font-bold text-slate-800 px-1.5 flex items-center gap-1.5 whitespace-nowrap">
          <CalendarIcon className="w-3.5 h-3.5 text-[#F97316]" />
          {dateLabel}
        </span>
        <button
          type="button"
          onClick={onNext}
          title={nextTitle}
          aria-label={nextTitle}
          className="p-1.5 sm:p-1 hover:bg-slate-100 rounded text-slate-600 transition cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

/**
 * Shared top bar for event progress (detached from calendar period bar).
 */
export default function CalendarControlBar({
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

  if (!activeEvent && !eventsLoaded) {
    return null;
  }

  return (
    <div className="flex items-center justify-end">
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
            className="w-full bg-white hover:bg-orange-50/30 border border-slate-200 hover:border-orange-300 rounded-xl px-3.5 py-2.5 shadow-sm transition cursor-pointer group"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 md:gap-4">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Trophy className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
                  <span className="text-[10px] font-sans font-bold uppercase tracking-wider text-slate-400 shrink-0 hidden sm:inline">
                    {t('weekly.eventLabel')}
                  </span>
                  <span className="text-xs font-['Outfit'] font-extrabold text-[#111827] truncate group-hover:text-[#EA580C] transition">
                    {activeEvent.title}
                  </span>
                  <span className={`text-[10px] font-sans tabular-nums font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                    isPast
                      ? 'bg-slate-200 text-slate-600'
                      : daysLeft <= 7
                        ? 'bg-orange-100 text-[#EA580C]'
                        : 'bg-slate-50 border border-slate-200 text-slate-600'
                  }`}>
                    {countdownLabel}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 md:hidden">
                  {orderedEvents.length > 1 && (
                    <div className="flex items-center bg-slate-50 border border-slate-200 rounded-md overflow-hidden" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setSelectedEventIdx((prev) => (prev - 1 + orderedEvents.length) % orderedEvents.length)}
                        title={t('weekly.prevEvent')}
                        aria-label={t('weekly.prevEvent')}
                        className="p-0.5 hover:bg-slate-100 text-slate-500 cursor-pointer"
                      >
                        <ChevronLeft className="w-3 h-3" />
                      </button>
                      <span className="px-1 text-[10px] font-sans tabular-nums font-bold text-slate-500">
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

                  <span className={`font-sans text-xs font-extrabold tabular-nums ${
                    pct >= 100 ? 'text-[#15803D]' : 'text-[#EA580C]'
                  }`}>
                    {pct}%
                  </span>
                </div>
              </div>

              {/* Barra de Loading da Evolução do Evento */}
              <div className="flex-1 min-w-0 flex items-center gap-3">
                <div className="relative h-2 w-full bg-slate-200/80 rounded-full overflow-hidden">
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

                <span className={`hidden md:inline font-sans text-xs font-extrabold tabular-nums shrink-0 ${
                  pct >= 100 ? 'text-[#15803D]' : 'text-[#EA580C]'
                }`}>
                  {pct}%
                </span>
              </div>

              <div className="flex items-center justify-between md:justify-end gap-3 text-xs font-sans tabular-nums text-slate-500 shrink-0">
                <span className="truncate">
                  <strong className="text-slate-700 font-semibold">{completedW}/{totalW}</strong> {t('weekly.workoutsUnit')}
                  {partialW > 0 ? ` • ${partialW} ${t('weekly.partialShort')}` : ''}
                  {missedW > 0 ? ` • ${missedW} ${t('weekly.missedShort')}` : ''}
                </span>
                <span className="shrink-0 font-semibold text-slate-700">
                  {plannedKm > 0
                    ? `${formatKm(executedKm)} / ${formatKm(plannedKm)} km`
                    : `${formatMinutesToHours(executedMin)} / ${formatMinutesToHours(plannedMin)}`}
                </span>
                {orderedEvents.length > 1 && (
                  <div className="hidden md:flex items-center bg-slate-50 border border-slate-200 rounded-md overflow-hidden" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => setSelectedEventIdx((prev) => (prev - 1 + orderedEvents.length) % orderedEvents.length)}
                      title={t('weekly.prevEvent')}
                      aria-label={t('weekly.prevEvent')}
                      className="p-0.5 hover:bg-slate-100 text-slate-500 cursor-pointer"
                    >
                      <ChevronLeft className="w-3 h-3" />
                    </button>
                    <span className="px-1 text-[10px] font-sans tabular-nums font-bold text-slate-500">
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
              </div>
            </div>
          </div>
        );
      })() : (
        <button
          type="button"
          onClick={() => onOpenEventPlanner?.()}
          className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-dashed border-orange-300 bg-orange-50/60 hover:bg-orange-100/70 text-xs font-sans font-semibold text-[#EA580C] transition cursor-pointer"
        >
          <Trophy className="w-3.5 h-3.5 text-[#F97316]" />
          {t('weekly.createEventPrompt')}
        </button>
      )}
    </div>
  );
}
