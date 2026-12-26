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
  onChangeFilterModality,
  standaloneMobile = false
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
    <div
      className={`${
        standaloneMobile
          ? 'bg-white dark:bg-[#111827] sm:bg-slate-50/95 sm:dark:bg-[#111827] rounded-xl sm:rounded-none border border-slate-200 dark:border-slate-800 sm:border-0 sm:border-b sm:border-slate-200 sm:dark:border-slate-800 shadow-xs sm:shadow-none mb-2 sm:mb-0'
          : 'bg-slate-50/95 dark:bg-[#111827] border-b border-slate-200 dark:border-slate-800'
      } px-3 sm:px-3.5 py-2 flex flex-col sm:flex-row sm:items-center gap-2`}
    >
      <div className="flex items-center justify-between gap-2 sm:contents">
        <div className="flex bg-slate-200/75 dark:bg-slate-800 p-0.5 rounded-lg font-sans text-xs font-semibold sm:order-1">
          <button
            type="button"
            onClick={isWeekly ? undefined : onSelectWeekly}
            className={`px-3 py-1.5 rounded-md transition cursor-pointer ${
              isWeekly
                ? 'bg-[#111827] dark:bg-[#F97316] text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t('weekly.weekly')}
          </button>
          <button
            type="button"
            onClick={!isWeekly ? undefined : onSelectMonthly}
            className={`px-3 py-1.5 rounded-md transition cursor-pointer ${
              !isWeekly
                ? 'bg-[#111827] dark:bg-[#F97316] text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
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
                ? 'bg-orange-50 dark:bg-orange-500/20 text-[#EA580C] dark:text-orange-300 border-orange-200 dark:border-orange-500/40'
                : 'bg-white dark:bg-[#1E293B] hover:bg-orange-50 dark:hover:bg-orange-500/15 text-slate-700 dark:text-slate-200 hover:text-[#EA580C] dark:hover:text-orange-300 border-slate-200 dark:border-slate-700 hover:border-orange-200 dark:hover:border-orange-500/40 shadow-2xs'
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
                    ? 'bg-orange-50 dark:bg-orange-500/20 text-[#EA580C] dark:text-orange-300 border-orange-200 dark:border-orange-500/40 shadow-2xs'
                    : 'bg-white dark:bg-[#1E293B] hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white border-slate-200 dark:border-slate-700 shadow-2xs'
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
                <div className="absolute right-0 top-full mt-1.5 z-50 w-44 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl p-1 font-sans animate-fade-in">
                  <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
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
                            ? 'bg-orange-50 dark:bg-orange-500/20 text-[#EA580C] dark:text-orange-300 font-semibold'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium'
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

      <div className="sm:order-2 flex items-center justify-between sm:justify-start gap-1.5 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 px-2 py-1 rounded-lg shadow-2xs">
        <button
          type="button"
          onClick={onPrev}
          title={prevTitle}
          aria-label={prevTitle}
          className="p-1.5 sm:p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded text-slate-600 dark:text-slate-300 transition cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="font-sans tabular-nums text-xs font-bold text-slate-800 dark:text-slate-100 px-1.5 flex items-center gap-1.5 whitespace-nowrap">
          <CalendarIcon className="w-3.5 h-3.5 text-[#F97316]" />
          {dateLabel}
        </span>
        <button
          type="button"
          onClick={onNext}
          title={nextTitle}
          aria-label={nextTitle}
          className="p-1.5 sm:p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded text-slate-600 dark:text-slate-300 transition cursor-pointer"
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
  onOpenEventReplan,
  onEventsLoaded
}) {
  const { t } = useI18n();
  const [athleteEvents, setAthleteEvents] = useState([]);
  const [eventsLoaded, setEventsLoaded] = useState(false);
  const [activeMobileIdx, setActiveMobileIdx] = useState(0);
  const [activeDesktopIdx, setActiveDesktopIdx] = useState(0);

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

  useEffect(() => {
    if (eventsLoaded && onEventsLoaded) {
      onEventsLoaded(orderedEvents);
    }
  }, [eventsLoaded, orderedEvents, onEventsLoaded]);

  if (orderedEvents.length === 0 && !eventsLoaded) {
    return null;
  }

  if (orderedEvents.length === 0) {
    return (
      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={() => onOpenEventPlanner?.()}
          className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-dashed border-orange-300 dark:border-orange-500/50 bg-orange-50/60 dark:bg-orange-500/10 hover:bg-orange-100/70 dark:hover:bg-orange-500/20 text-xs font-sans font-semibold text-[#EA580C] dark:text-orange-300 transition cursor-pointer"
        >
          <Trophy className="w-3.5 h-3.5 text-[#F97316]" />
          {t('weekly.createEventPrompt')}
        </button>
      </div>
    );
  }

  const totalEvents = orderedEvents.length;
  const isSingle = totalEvents === 1;
  const hasDesktopArrows = totalEvents > 2;
  const safeMobileIdx = Math.min(activeMobileIdx, Math.max(0, totalEvents - 1));
  const safeDesktopIdx = Math.min(activeDesktopIdx, Math.max(0, totalEvents - 1));
  const todayIso = formatIsoDate(new Date());

  const handlePrevMobileEvent = (e) => {
    e.stopPropagation();
    setActiveMobileIdx((prev) => (prev - 1 + totalEvents) % totalEvents);
  };

  const handleNextMobileEvent = (e) => {
    e.stopPropagation();
    setActiveMobileIdx((prev) => (prev + 1) % totalEvents);
  };

  const handlePrevDesktopEvent = (e) => {
    e.stopPropagation();
    setActiveDesktopIdx((prev) => (prev - 1 + totalEvents) % totalEvents);
  };

  const handleNextDesktopEvent = (e) => {
    e.stopPropagation();
    setActiveDesktopIdx((prev) => (prev + 1) % totalEvents);
  };

  const desktopEvents = isSingle
    ? [orderedEvents[0]]
    : totalEvents === 2
      ? [orderedEvents[0], orderedEvents[1]]
      : [orderedEvents[safeDesktopIdx], orderedEvents[(safeDesktopIdx + 1) % totalEvents]];

  const renderEventCard = (ev, { key, horizontalSingle = false, mobileFooter = false } = {}) => {
    const pct = Math.max(0, Math.min(100, Number(ev.progressPct ?? 0)));
    const totalW = Number(ev.totalWorkoutsCount ?? 0);
    const completedW = Number(ev.completedWorkoutsCount ?? 0);
    const partialW = Number(ev.partialWorkoutsCount ?? 0);
    const missedW = Number(ev.missedWorkoutsCount ?? 0);
    const executedKm = Number(ev.executedTotalKm ?? 0);
    const plannedKm = Number(ev.plannedTotalKm ?? 0);
    const executedMin = Number(ev.executedTotalMinutes ?? 0);
    const plannedMin = Number(ev.plannedTotalMinutes ?? 0);
    const daysLeft = ev.daysRemaining;
    const isPast = ev.targetDate && ev.targetDate < todayIso;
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
        key={key}
        onClick={() => {
          if (onOpenEventReplan) onOpenEventReplan(ev);
          else onOpenEventPlanner?.();
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (onOpenEventReplan) onOpenEventReplan(ev);
            else onOpenEventPlanner?.();
          }
        }}
        title={t('weekly.eventClickHint')}
        className="w-full bg-white dark:bg-[#111827] hover:bg-orange-50/30 dark:hover:bg-[#1E293B] border border-slate-200 dark:border-slate-800 hover:border-orange-300 dark:hover:border-orange-500/50 rounded-xl px-3.5 py-2.5 shadow-sm transition cursor-pointer group"
      >
        <div className={`flex flex-col ${horizontalSingle ? 'md:flex-row md:items-center md:gap-4' : ''} justify-between gap-2`}>
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <Trophy className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
              <span className="text-[10px] font-sans font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 shrink-0 hidden sm:inline">
                {t('weekly.eventLabel')}
              </span>
              <span className="text-xs font-['Outfit'] font-extrabold text-[#111827] dark:text-white truncate group-hover:text-[#EA580C] dark:group-hover:text-orange-400 transition">
                {ev.title}
              </span>
              <span className={`text-[10px] font-sans tabular-nums font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                isPast
                  ? 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  : daysLeft <= 7
                    ? 'bg-orange-100 dark:bg-orange-500/20 text-[#EA580C] dark:text-orange-300'
                    : 'bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}>
                {countdownLabel}
              </span>
            </div>

            <span className={`${horizontalSingle ? 'md:hidden ' : ''}font-sans text-xs font-extrabold tabular-nums shrink-0 ${
              pct >= 100 ? 'text-[#15803D] dark:text-emerald-400' : 'text-[#EA580C] dark:text-orange-400'
            }`}>
              {pct}%
            </span>
          </div>

          {/* Barra de Loading da Evolução do Evento */}
          <div className="flex-1 min-w-0 flex items-center gap-3">
            <div className="relative h-2 w-full bg-slate-200/80 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-700 ease-out relative overflow-hidden ${barFillClass}`}
                style={{ width: `${pct}%`, minWidth: pct > 0 ? '8px' : '0px' }}
              >
                {pct > 0 && pct < 100 && (
                  <div className="absolute inset-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent event-loading-shimmer" />
                )}
              </div>
              <div className="pointer-events-none absolute inset-y-0 left-1/4 w-px bg-white/60 dark:bg-slate-900/60" />
              <div className="pointer-events-none absolute inset-y-0 left-2/4 w-px bg-white/60 dark:bg-slate-900/60" />
              <div className="pointer-events-none absolute inset-y-0 left-3/4 w-px bg-white/60 dark:bg-slate-900/60" />
            </div>

            {horizontalSingle && (
              <span className={`hidden md:inline font-sans text-xs font-extrabold tabular-nums shrink-0 ${
                pct >= 100 ? 'text-[#15803D] dark:text-emerald-400' : 'text-[#EA580C] dark:text-orange-400'
              }`}>
                {pct}%
              </span>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 text-xs font-sans tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
            <span className="truncate">
              <strong className="text-slate-700 dark:text-slate-200 font-semibold">{completedW}/{totalW}</strong> {t('weekly.workoutsUnit')}
              {partialW > 0 ? ` • ${partialW} ${t('weekly.partialShort')}` : ''}
              {missedW > 0 ? ` • ${missedW} ${t('weekly.missedShort')}` : ''}
            </span>
            <span className="shrink-0 font-semibold text-slate-700 dark:text-slate-200">
              {plannedKm > 0
                ? `${formatKm(executedKm)} / ${formatKm(plannedKm)} km`
                : `${formatMinutesToHours(executedMin)} / ${formatMinutesToHours(plannedMin)}`}
            </span>
          </div>
        </div>

        {mobileFooter && totalEvents > 1 && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 select-none [-webkit-tap-highlight-color:transparent]"
          >
            <div className="flex items-center gap-1.5">
              {orderedEvents.map((item, dotIdx) => (
                <span
                  key={item.id || dotIdx}
                  className={`h-1.5 rounded-full transition-all ${
                    dotIdx === safeMobileIdx ? 'w-4 bg-[#F97316]' : 'w-1.5 bg-slate-200 dark:bg-slate-700'
                  }`}
                />
              ))}
              <span className="ml-1 text-[11px] font-sans font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                {safeMobileIdx + 1}/{totalEvents}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrevMobileEvent}
                aria-label={t('weekly.prevEvent')}
                className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-95 flex items-center justify-center text-slate-600 dark:text-slate-300 transition cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleNextMobileEvent}
                aria-label={t('weekly.nextEvent')}
                className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-95 flex items-center justify-center text-slate-600 dark:text-slate-300 transition cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div>
      {/* Mobile: sempre 1 card, com setas quando houver mais de 1 */}
      <div className="md:hidden">
        {renderEventCard(orderedEvents[safeMobileIdx], {
          key: `m-${orderedEvents[safeMobileIdx].id || safeMobileIdx}`,
          mobileFooter: true
        })}
      </div>

      {/* Desktop: 1 card = 100%, 2 cards = 50% cada, >2 cards = mostra 2 + setas laterais */}
      <div className="hidden md:flex items-stretch gap-2.5">
        {hasDesktopArrows && (
          <button
            type="button"
            onClick={handlePrevDesktopEvent}
            title={t('weekly.prevEvent')}
            aria-label={t('weekly.prevEvent')}
            className="w-8 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 hover:border-orange-300 dark:hover:border-orange-500/50 hover:bg-orange-50/40 dark:hover:bg-[#1E293B] active:scale-95 text-slate-600 dark:text-slate-300 hover:text-[#EA580C] dark:hover:text-orange-400 flex items-center justify-center shrink-0 shadow-sm transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}

        <div className={`flex-1 min-w-0 grid ${isSingle ? 'grid-cols-1' : 'grid-cols-2'} gap-3`}>
          {desktopEvents.map((ev, idx) =>
            renderEventCard(ev, {
              key: `d-${ev.id || idx}-${safeDesktopIdx}`,
              horizontalSingle: isSingle
            })
          )}
        </div>

        {hasDesktopArrows && (
          <button
            type="button"
            onClick={handleNextDesktopEvent}
            title={t('weekly.nextEvent')}
            aria-label={t('weekly.nextEvent')}
            className="w-8 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 hover:border-orange-300 dark:hover:border-orange-500/50 hover:bg-orange-50/40 dark:hover:bg-[#1E293B] active:scale-95 text-slate-600 dark:text-slate-300 hover:text-[#EA580C] dark:hover:text-orange-400 flex items-center justify-center shrink-0 shadow-sm transition cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
