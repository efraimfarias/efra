import React, { useState, useEffect, useMemo } from 'react';
import {
  Trophy,
  Calendar,
  Sparkles,
  Check,
  AlertTriangle,
  ShieldAlert,
  Clock,
  Route,
  Zap,
  Trash2,
  ArrowLeft,
  RefreshCw,
  CheckCircle2
} from './GoogleIcon';
import ModalitySelector from './workout/ModalitySelector';
import GoogleIcon from './GoogleIcon';
import { getModalitySchema, getModalityLabel, getSchemaGroupLabel } from '../schemas/modalitySchema';
import { useI18n } from '../i18n/I18nContext';

const formatMinutesToHours = (mins) => {
  const m = Math.max(0, Math.round(mins || 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return `${h}h ${String(rem).padStart(2, '0')}m`;
};

const formatDateBr = (iso) => {
  if (!iso) return '';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

const MULTISPORT_FORMATS = [
  { id: 'SPRINT', label: 'Sprint', tag: '750m + 20k + 5k', swimM: '750', bikeKm: '20', runKm: '5' },
  { id: 'OLYMPIC', label: 'Olímpico', tag: '1.5k + 40k + 10k', swimM: '1500', bikeKm: '40', runKm: '10' },
  { id: 'HALF_703', label: 'Half / 70.3', tag: '1.9k + 90k + 21.1k', swimM: '1900', bikeKm: '90', runKm: '21.1' },
  { id: 'FULL_1406', label: 'Full / 140.6', tag: '3.8k + 180k + 42.2k', swimM: '3800', bikeKm: '180', runKm: '42.2' },
  { id: 'DUATHLON', label: 'Duathlon', tag: '5k + 20k + 2.5k', swimM: '0', bikeKm: '20', runKm: '7.5' }
];

const DISTANCE_PRESETS_BY_GROUP = {
  RUN_WALK: [
    { label: '5k', val: '5' },
    { label: '10k', val: '10' },
    { label: '21.1k', val: '21.1' },
    { label: '42.2k', val: '42.2' }
  ],
  CYCLING: [
    { label: '40k', val: '40' },
    { label: '80k', val: '80' },
    { label: '100k', val: '100' },
    { label: '160k', val: '160' }
  ],
  SWIMMING: [
    { label: '750m', val: '0.75' },
    { label: '1.5k', val: '1.5' },
    { label: '3k', val: '3' },
    { label: '5k', val: '5' }
  ]
};

export default function EventPlannerModal({ isOpen = true, onClose, onPlanSaved, athleteId = 1, initialReplanEvent = null, refreshTrigger = 0, onSelectWorkout }) {
  const { L, lang } = useI18n();
  const [step, setStep] = useState('form'); // 'form' | 'event-workouts' | 'replan' | 'preview'
  const [eventName, setEventName] = useState('');
  const [targetDate, setTargetDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 42);
    return d.toISOString().split('T')[0];
  });
  const [weeklyFrequencyDays, setWeeklyFrequencyDays] = useState(3);
  const [modality, setModality] = useState('Run');
  const [eventDistanceKm, setEventDistanceKm] = useState('5');
  const [multisportFormat, setMultisportFormat] = useState('HALF_703');
  const [multiSwimM, setMultiSwimM] = useState('1900');
  const [multiBikeKm, setMultiBikeKm] = useState('90');
  const [multiRunKm, setMultiRunKm] = useState('21.1');
  const [goalMetricType, setGoalMetricType] = useState('TIME'); // 'TIME' | 'PACE' | 'POWER_SPEED' | 'FINISH'
  const [goalTargetValue, setGoalTargetValue] = useState('');
  const [currentBaselineValue, setCurrentBaselineValue] = useState('');
  const [coachPromptNotes, setCoachPromptNotes] = useState('');
  const [priority, setPriority] = useState('A');
  const [periodizationModel, setPeriodizationModel] = useState('AUTO');
  const [transitionWeeks, setTransitionWeeks] = useState(1);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [previewPlan, setPreviewPlan] = useState(null);
  const [existingEvents, setExistingEvents] = useState([]);

  // Replan state
  const [replanEvent, setReplanEvent] = useState(null);
  const [replanOriginStep, setReplanOriginStep] = useState('form');
  const [replanFromDate, setReplanFromDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [replanFrequency, setReplanFrequency] = useState(3);
  const [replanNotes, setReplanNotes] = useState('');
  const [markOverdueAsMissed, setMarkOverdueAsMissed] = useState(true);
  const [replanSummary, setReplanSummary] = useState(null);
  const [loadingReplanSummary, setLoadingReplanSummary] = useState(false);

  // Event workouts inspection state
  const [eventWorkoutsTarget, setEventWorkoutsTarget] = useState(null);
  const [eventWorkoutsData, setEventWorkoutsData] = useState(null);
  const [loadingEventWorkouts, setLoadingEventWorkouts] = useState(false);
  const [eventStatusFilter, setEventStatusFilter] = useState('ALL'); // 'ALL' | 'COMPLETED' | 'PARTIAL' | 'MISSED' | 'FUTURE'
  const [eventTimeFilter, setEventTimeFilter] = useState('ALL'); // 'ALL' | 'PAST' | 'FUTURE'
  const [eventSearchQuery, setEventSearchQuery] = useState('');

  const schema = useMemo(() => getModalitySchema(modality), [modality]);

  const computedMultisport = useMemo(() => {
    const sKm = (parseFloat(multiSwimM) || 0) / 1000;
    const bKm = parseFloat(multiBikeKm) || 0;
    const rKm = parseFloat(multiRunKm) || 0;
    const total = Math.round((sKm + bKm + rKm) * 100) / 100;
    const fmt = MULTISPORT_FORMATS.find(f => f.id === multisportFormat);
    const parts = [];
    if ((parseFloat(multiSwimM) || 0) > 0) parts.push(`${multiSwimM}m ${L('Natação', 'Swim', 'Natación')}`);
    if (bKm > 0) parts.push(`${bKm}km ${L('Bike', 'Bike', 'Bici')}`);
    if (rKm > 0) parts.push(`${rKm}km ${L('Corrida', 'Run', 'Carrera')}`);
    const fmtLabel = fmt?.id === 'OLYMPIC' ? L('Olímpico', 'Olympic', 'Olímpico') : fmt?.label;
    const labelPrefix = fmtLabel || L('Personalizado', 'Custom', 'Personalizado');
    const label = parts.length > 0 ? `${labelPrefix} (${parts.join(' + ')})` : labelPrefix;
    return { total, label };
  }, [L, multiSwimM, multiBikeKm, multiRunKm, multisportFormat]);

  const handleModalityChange = (nextModality) => {
    setModality(nextModality);
    const nextSchema = getModalitySchema(nextModality);
    if (nextSchema.id === 'RUN_WALK') {
      setEventDistanceKm('5');
      if (goalMetricType === 'POWER_SPEED') setGoalMetricType('TIME');
    } else if (nextSchema.id === 'CYCLING') {
      setEventDistanceKm('80');
      setGoalMetricType('POWER_SPEED');
    } else if (nextSchema.id === 'SWIMMING') {
      setEventDistanceKm('1.5');
      setGoalMetricType('TIME');
    } else if (nextSchema.id === 'GYM_STRENGTH') {
      setEventDistanceKm('');
      setGoalMetricType('FINISH');
    } else if (nextSchema.id === 'MULTISPORT') {
      setGoalMetricType('TIME');
    }
  };

  const handleSelectMultisportFormat = (fmt) => {
    setMultisportFormat(fmt.id);
    setMultiSwimM(fmt.swimM);
    setMultiBikeKm(fmt.bikeKm);
    setMultiRunKm(fmt.runKm);
  };

  const loadExistingEvents = async () => {
    try {
      const res = await fetch(`/api/events?athleteId=${athleteId}`, { credentials: 'include' });
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list)) setExistingEvents(list);
      }
    } catch {
      // ignore
    }
  };

  const loadReplanSummary = async (evId, fromDateValue) => {
    if (!evId) return;
    setLoadingReplanSummary(true);
    try {
      const qs = fromDateValue ? `?fromDate=${encodeURIComponent(fromDateValue)}` : '';
      const res = await fetch(`/api/events/${evId}/replan-summary${qs}`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setReplanSummary(data);
      }
    } catch {
      // ignore
    } finally {
      setLoadingReplanSummary(false);
    }
  };

  const loadEventWorkouts = async (evId) => {
    if (!evId) return;
    setLoadingEventWorkouts(true);
    try {
      const res = await fetch(`/api/events/${evId}/workouts`, { credentials: 'include' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || L(`Erro ao carregar treinos do evento (${res.status})`, `Error loading event workouts (${res.status})`, `Error al cargar entrenamientos del evento (${res.status})`));
      }
      setEventWorkoutsData(data);
    } catch (err) {
      setError(err.message || L('Falha ao carregar treinos do evento.', 'Failed to load event workouts.', 'Error al cargar entrenamientos del evento.'));
    } finally {
      setLoadingEventWorkouts(false);
    }
  };

  const openEventWorkouts = (ev) => {
    setEventWorkoutsTarget(ev);
    setEventWorkoutsData(null);
    setEventStatusFilter('ALL');
    setEventTimeFilter('ALL');
    setEventSearchQuery('');
    setError('');
    setStep('event-workouts');
    loadEventWorkouts(ev.id);
  };

  const openReplanForEvent = (ev, origin = 'form') => {
    const todayIso = new Date().toISOString().split('T')[0];
    setReplanEvent(ev);
    setReplanOriginStep(origin);
    setReplanFromDate(todayIso);
    setReplanFrequency(ev?.weeklyFrequencyDays || 3);
    setReplanNotes('');
    setMarkOverdueAsMissed(true);
    setReplanSummary(null);
    setError('');
    setStep('replan');
    loadReplanSummary(ev.id, todayIso);
  };

  useEffect(() => {
    if (isOpen) {
      setPreviewPlan(null);
      setError('');
      loadExistingEvents();
      if (initialReplanEvent?.id) {
        openEventWorkouts(initialReplanEvent);
      } else {
        setStep('form');
        setReplanEvent(null);
        setEventWorkoutsTarget(null);
      }
    }
  }, [isOpen, athleteId, initialReplanEvent]);

  useEffect(() => {
    if (isOpen && step === 'event-workouts' && eventWorkoutsTarget?.id && refreshTrigger > 0) {
      loadEventWorkouts(eventWorkoutsTarget.id);
    }
  }, [refreshTrigger]);

  const filteredEventWorkouts = useMemo(() => {
    const all = eventWorkoutsData?.workouts || [];
    const todayIso = eventWorkoutsData?.today || new Date().toISOString().split('T')[0];
    const q = eventSearchQuery.trim().toLowerCase();

    return all.filter((w) => {
      const st = (w.status || 'PLANNED').toUpperCase();
      const d = w.date || '';
      const isPast = d && d < todayIso;

      if (eventTimeFilter === 'PAST' && !isPast) return false;
      if (eventTimeFilter === 'FUTURE' && isPast) return false;

      if (eventStatusFilter === 'COMPLETED' && st !== 'COMPLETED') return false;
      if (eventStatusFilter === 'PARTIAL' && st !== 'PARTIAL') return false;
      if (eventStatusFilter === 'MISSED' && !(st === 'MISSED' || (st === 'PLANNED' && isPast))) return false;
      if (eventStatusFilter === 'FUTURE' && !(st === 'PLANNED' && !isPast)) return false;

      if (q) {
        const hay = `${w.title || ''} ${w.date || ''} ${w.modality || ''} ${w.sessionType || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [eventWorkoutsData, eventStatusFilter, eventTimeFilter, eventSearchQuery]);

  // Group preview workouts by ISO week / month label for clean display
  const groupedWorkouts = useMemo(() => {
    if (!previewPlan?.workouts) return [];
    const groups = [];
    let currentWeekKey = null;
    let currentGroup = null;

    for (const w of previewPlan.workouts) {
      const d = new Date(`${w.date}T12:00:00`);
      const monday = new Date(d);
      const day = monday.getDay();
      const diff = day === 0 ? -6 : 1 - day;
      monday.setDate(monday.getDate() + diff);
      const weekKey = monday.toISOString().split('T')[0];

      if (weekKey !== currentWeekKey) {
        currentWeekKey = weekKey;
        currentGroup = {
          weekStart: weekKey,
          label: `${L('Semana de', 'Week of', 'Semana del')} ${formatDateBr(weekKey)}`,
          items: []
        };
        groups.push(currentGroup);
      }
      currentGroup.items.push(w);
    }
    return groups;
  }, [L, previewPlan]);

  if (!isOpen) return null;

  const handleGeneratePreview = async (e) => {
    e.preventDefault();
    if (!eventName.trim()) {
      setError(L('Informe o Nome do Evento.', 'Enter the Event Name.', 'Ingresa el Nombre del Evento.'));
      return;
    }
    if (!targetDate) {
      setError(L('Informe a Data de Realização do evento.', 'Select the Event Date.', 'Selecciona la Fecha del Evento.'));
      return;
    }

    setGenerating(true);
    setError('');

    try {
      const isMulti = schema.id === 'MULTISPORT';
      const isGym = schema.id === 'GYM_STRENGTH';
      const distNum = isMulti
        ? (computedMultisport.total > 0 ? computedMultisport.total : null)
        : isGym
          ? null
          : (eventDistanceKm !== '' ? parseFloat(eventDistanceKm) : null);
      const distLabel = isMulti
        ? computedMultisport.label
        : (distNum ? `${distNum} km` : '');

      const res = await fetch('/api/events/generate-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          athleteId,
          eventName: eventName.trim(),
          targetDate,
          weeklyFrequencyDays,
          modality,
          eventDistanceKm: distNum,
          targetDistanceLabel: distLabel,
          goalMetricType,
          goalTargetValue: goalTargetValue.trim(),
          currentBaselineValue: currentBaselineValue.trim(),
          coachPromptNotes: coachPromptNotes.trim(),
          priority,
          periodizationModel,
          transitionWeeks
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || L(`Erro ao gerar planejamento (${res.status})`, `Error generating plan (${res.status})`, `Error al generar plan (${res.status})`));
      }

      setPreviewPlan(data);
      setStep('preview');
    } catch (err) {
      setError(err.message || L('Falha ao gerar o plano com o Treinador IA.', 'Failed to generate AI Coach plan.', 'Error al generar el plan con el Entrenador IA.'));
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateReplanPreview = async (e) => {
    e.preventDefault();
    if (!replanEvent?.id) return;
    setGenerating(true);
    setError('');

    try {
      const res = await fetch(`/api/events/${replanEvent.id}/replan-preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          fromDate: replanFromDate,
          weeklyFrequency: replanFrequency,
          coachPromptNotes: replanNotes.trim(),
          markOverdueAsMissed
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || L(`Erro ao recalcular planejamento (${res.status})`, `Error recalculating plan (${res.status})`, `Error al recalcular plan (${res.status})`));
      }
      setPreviewPlan(data);
      setStep('preview');
    } catch (err) {
      setError(err.message || L('Falha ao recalcular os próximos treinos.', 'Failed to recalculate upcoming workouts.', 'Error al recalcular próximos entrenamientos.'));
    } finally {
      setGenerating(false);
    }
  };

  const handleConfirmSave = async () => {
    if (!previewPlan) return;
    setSaving(true);
    setError('');

    try {
      const endpoint = previewPlan.isReplan && previewPlan.eventId
        ? `/api/events/${previewPlan.eventId}/replan-confirm`
        : '/api/events/confirm-plan';

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(previewPlan)
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || L(`Erro ao salvar plano (${res.status})`, `Error saving plan (${res.status})`, `Error al guardar el plan (${res.status})`));
      }

      const saved = await res.json();
      onPlanSaved?.(saved);
      onClose();
    } catch (err) {
      setError(err.message || L('Falha ao salvar os treinos na planilha.', 'Failed to save workouts to schedule.', 'Error al guardar entrenamientos en el calendario.'));
    } finally {
      setSaving(false);
    }
  };

  const handleCancelPreview = () => {
    const wasReplan = previewPlan?.isReplan;
    setPreviewPlan(null);
    setStep(wasReplan ? 'replan' : 'form');
  };

  const handleDeleteEvent = async (ev) => {
    if (!window.confirm(L(`Excluir o evento "${ev.title}" e seus treinos planejados ainda não realizados?`, `Delete event "${ev.title}" and its uncompleted planned workouts?`, `¿Eliminar el evento "${ev.title}" y sus entrenamientos planificados no realizados?`))) return;
    try {
      const res = await fetch(`/api/events/${ev.id}?deletePlannedWorkouts=true`, {
        method: 'DELETE',
        credentials: 'include'
      });
      if (res.ok) {
        await loadExistingEvents();
        onPlanSaved?.();
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="max-w-[1720px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 animate-fade-in">
      {/* Top Page Header (padrão Dashboard / Badges — sem aparência de modal) */}
      <div className="bg-white dark:bg-[#111827] p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white transition cursor-pointer shrink-0"
            title={L('Voltar', 'Back', 'Volver')}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{L('Voltar', 'Back', 'Volver')}</span>
          </button>
          <div className="w-11 h-11 rounded-2xl bg-[#111827] dark:bg-[#1E293B] border-2 border-[#F97316] flex items-center justify-center text-[#F97316] shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-2xl font-bold font-['Outfit'] text-[#111827] dark:text-white">
                {step === 'form'
                  ? L('Cadastrar Evento Esportivo & Treinador IA', 'Create Sports Event & AI Coach', 'Crear Evento Deportivo y Entrenador IA')
                  : step === 'event-workouts'
                    ? L('Treinos & Progresso do Evento', 'Event Workouts & Progress', 'Entrenamientos y Progreso del Evento')
                    : step === 'replan'
                      ? L('Redefinir Próximos Treinos do Evento', 'Replan Upcoming Event Workouts', 'Redefinir Próximos Entrenamientos')
                      : previewPlan?.isReplan
                        ? L('Replanejamento Inteligente (Revisão)', 'Smart Replanning (Review)', 'Replanificación Inteligente (Revisión)')
                        : L('Resumo do Planejamento IA (Revisão)', 'AI Training Plan Summary (Review)', 'Resumen del Plan IA (Revisión)')}
              </h1>
              <span className="text-[10px] font-sans font-bold bg-[#F97316] text-white px-2 py-0.5 rounded uppercase">
                {step === 'form'
                  ? L('EFRA IA', 'EFRA AI', 'EFRA IA')
                  : step === 'event-workouts'
                    ? L('HISTÓRICO & AGENDA', 'HISTORY & SCHEDULE', 'HISTORIAL Y AGENDA')
                    : step === 'replan'
                      ? L('ANÁLISE DE HISTÓRICO', 'HISTORY ANALYSIS', 'ANÁLISIS DE HISTORIAL')
                      : L('AGUARDANDO CONFIRMAÇÃO', 'AWAITING CONFIRMATION', 'PENDIENTE DE CONFIRMACIÓN')}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-sans mt-0.5">
              {step === 'form'
                ? L('Informe o evento, data, dias/semana e modalidade para o Treinador IA montar a planilha', 'Enter event, date, days/week, and sport for the AI Coach to build your plan', 'Indica evento, fecha, días/semana y modalidad para que el Entrenador IA arme el plan')
                : step === 'event-workouts'
                  ? L('Acompanhe todos os treinos passados, executados e futuros deste ciclo antes de redefinir', 'Review all past, completed, and upcoming workouts of this cycle before replanning', 'Revisa todos los entrenamientos pasados, realizados y futuros antes de redefinir')
                  : step === 'replan'
                    ? L('Preserva treinos feitos/parciais e recalcula apenas os próximos treinos com base no realizado', 'Preserves completed/partial workouts and recalculates only upcoming sessions based on your log', 'Preserva sesiones realizadas/parciales y recalcula solo los próximos entrenamientos')
                    : L('Revise todo o planejamento gerado antes de atualizar a planilha ou voltar', 'Review the full generated plan before saving to your calendar or going back', 'Revisa toda la planificación generada antes de guardarla en tu calendario')}
            </p>
          </div>
        </div>
      </div>

      {/* Body (natural full-page scroll) */}
      <div className="space-y-4 sm:space-y-5">
          {error && (
            <div className="p-3.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-200 rounded-xl text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {step === 'form' ? (
            <form onSubmit={handleGeneratePreview} className="space-y-5">
              {/* 1. Modalidade PRIMEIRO */}
              <div className="bg-white dark:bg-[#111827] p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs">
                <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center justify-between flex-wrap gap-2">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#F97316]" />
                    {L('1. MODALIDADE DO EVENTO', '1. EVENT SPORT / MODALITY', '1. MODALIDAD DEL EVENTO')}
                  </span>
                  <span className="text-[11px] font-['Outfit'] font-bold text-slate-700 dark:text-slate-200 bg-orange-50 dark:bg-orange-500/15 border border-orange-200/80 dark:border-orange-500/40 px-2.5 py-0.5 rounded-full normal-case tracking-normal">
                    {L('Selecionada:', 'Selected:', 'Seleccionada:')} <span className="text-[#EA580C] dark:text-orange-300">{getModalityLabel(schema.modality, lang)}</span>
                  </span>
                </div>

                <ModalitySelector value={modality} onChange={handleModalityChange} />
              </div>

              {/* 2. Dados do Evento (adaptados à Modalidade escolhida) */}
              <div className="bg-white dark:bg-[#111827] p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4 shadow-xs">
                <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#F97316]" />
                  {L('2. DADOS DO EVENTO ESPORTIVO', '2. SPORTS EVENT DETAILS', '2. DATOS DEL EVENTO DEPORTIVO')}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                  <div className={schema.id === 'MULTISPORT' || schema.id === 'GYM_STRENGTH' ? 'sm:col-span-8' : 'sm:col-span-6'}>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide mb-1">
                      {L('Nome do Evento *', 'Event Name *', 'Nombre del Evento *')}
                    </label>
                    <input
                      type="text"
                      value={eventName}
                      onChange={(e) => setEventName(e.target.value)}
                      placeholder={
                        schema.id === 'MULTISPORT'
                          ? L('Ex: Ironman 70.3 Floripa, Triathlon Internacional de Santos', 'e.g. Ironman 70.3, Sprint Triathlon', 'Ej: Ironman 70.3, Triatlón Olímpico')
                          : schema.id === 'CYCLING'
                            ? L("Ex: L'Étape Brasil, Gran Fondo Pomerode", 'e.g. Gran Fondo, Century Ride 100k', 'Ej: Gran Fondo, Vuelta Ciclista')
                            : schema.id === 'SWIMMING'
                              ? L('Ex: Travessia Marinha 1500m, Campeonato Master', 'e.g. Open Water 1500m, Masters Swim Meet', 'Ej: Travesía Aguas Abiertas 1500m')
                              : schema.id === 'GYM_STRENGTH'
                                ? L('Ex: Hyrox São Paulo, Desafio de Condicionamento', 'e.g. Hyrox, Functional Conditioning Challenge', 'Ej: Hyrox, Reto de Acondicionamiento')
                                : L('Ex: Corrida 5km de Curitiba, Meia Maratona', 'e.g. City 5K, Half Marathon', 'Ej: Carrera 5K, Media Maratón')
                      }
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-semibold text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                      required
                    />
                  </div>

                  <div className={schema.id === 'MULTISPORT' || schema.id === 'GYM_STRENGTH' ? 'sm:col-span-4' : 'sm:col-span-3'}>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide mb-1">
                      {L('Data de Realização *', 'Race / Event Date *', 'Fecha del Evento *')}
                    </label>
                    <input
                      type="date"
                      min={new Date().toISOString().split('T')[0]}
                      value={targetDate}
                      onChange={(e) => setTargetDate(e.target.value)}
                      className="w-full px-3 py-2.5 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-semibold text-[#111827] dark:text-white focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                      required
                    />
                  </div>

                  {/* Distância única só aparece para Corrida / Ciclismo / Natação */}
                  {schema.id !== 'MULTISPORT' && schema.id !== 'GYM_STRENGTH' && (
                    <div className="sm:col-span-3">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide mb-1">
                        {schema.id === 'SWIMMING' ? L('Distância (km)', 'Distance (km)', 'Distancia (km)') : L('Distância da Prova (km)', 'Race Distance (km)', 'Distancia de Carrera (km)')}
                      </label>
                      <input
                        type="number"
                        step="0.05"
                        min="0.1"
                        value={eventDistanceKm}
                        onChange={(e) => setEventDistanceKm(e.target.value)}
                        placeholder={schema.id === 'CYCLING' ? L('Ex: 40, 80, 100', 'e.g. 40, 80, 100', 'Ej: 40, 80, 100') : schema.id === 'SWIMMING' ? L('Ex: 1.5, 3', 'e.g. 1.5, 3', 'Ej: 1.5, 3') : L('Ex: 5, 10, 21.1', 'e.g. 5, 10, 21.1', 'Ej: 5, 10, 21.1')}
                        className="w-full px-3 py-2.5 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-semibold text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                      />
                      <div className="flex flex-wrap gap-1 mt-1.5 font-['IBM_Plex_Mono']">
                        {(DISTANCE_PRESETS_BY_GROUP[schema.id] || DISTANCE_PRESETS_BY_GROUP.RUN_WALK).map((preset) => (
                          <button
                            type="button"
                            key={preset.val}
                            onClick={() => setEventDistanceKm(preset.val)}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                              eventDistanceKm === preset.val
                                ? 'bg-[#111827] dark:bg-[#F97316] text-white border-[#111827] dark:border-[#F97316]'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Formato & Etapas específicas para MULTISPORT / Triathlon */}
                {schema.id === 'MULTISPORT' && (
                  <div className="bg-cyan-50/50 dark:bg-cyan-950/30 p-4 rounded-xl border border-cyan-200 dark:border-cyan-800/60 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-['IBM_Plex_Mono'] font-bold text-cyan-800 dark:text-cyan-300 uppercase tracking-wider">
                        {L('FORMATO & ETAPAS DA PROVA MULTIESPORTE', 'MULTISPORT RACE FORMAT & LEGS', 'FORMATO Y ETAPAS MULTIDEPORTE')}
                      </span>
                      <span className="text-[11px] font-['IBM_Plex_Mono'] font-bold bg-white dark:bg-[#1E293B] text-[#111827] dark:text-white px-2.5 py-0.5 rounded border border-cyan-200 dark:border-cyan-800/60">
                        {L('Total combinado:', 'Combined total:', 'Total combinado:')} {computedMultisport.total} km
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {MULTISPORT_FORMATS.map((fmt) => {
                        const isFmtActive = multisportFormat === fmt.id;
                        const fmtLabel = fmt.id === 'OLYMPIC' ? L('Olímpico', 'Olympic', 'Olímpico') : fmt.label;
                        return (
                          <button
                            type="button"
                            key={fmt.id}
                            onClick={() => handleSelectMultisportFormat(fmt)}
                            className={`px-3 py-1.5 rounded-xl border text-left transition cursor-pointer ${
                              isFmtActive
                                ? 'bg-[#111827] dark:bg-[#F97316] text-white border-[#111827] dark:border-[#EA580C] shadow-xs'
                                : 'bg-white dark:bg-[#1E293B] hover:bg-cyan-50 dark:hover:bg-cyan-950/50 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <div className="text-xs font-bold font-['Outfit']">{fmtLabel}</div>
                            <div className={`text-[9px] font-['IBM_Plex_Mono'] ${isFmtActive ? 'text-[#F97316] dark:text-orange-100' : 'text-slate-400 dark:text-slate-400'}`}>
                              {fmt.tag}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-['IBM_Plex_Mono']">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                          {L('Natação (metros)', 'Swimming (meters)', 'Natación (metros)')}
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="50"
                          value={multiSwimM}
                          onChange={(e) => {
                            setMultisportFormat('CUSTOM');
                            setMultiSwimM(e.target.value);
                          }}
                          className="w-full px-3 py-2 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold text-[#111827] dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                          {L('Ciclismo (km)', 'Cycling (km)', 'Ciclismo (km)')}
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          value={multiBikeKm}
                          onChange={(e) => {
                            setMultisportFormat('CUSTOM');
                            setMultiBikeKm(e.target.value);
                          }}
                          className="w-full px-3 py-2 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold text-[#111827] dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                          {L('Corrida (km)', 'Running (km)', 'Carrera (km)')}
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.1"
                          value={multiRunKm}
                          onChange={(e) => {
                            setMultisportFormat('CUSTOM');
                            setMultiRunKm(e.target.value);
                          }}
                          className="w-full px-3 py-2 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold text-[#111827] dark:text-white"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Objetivo Principal (Pace / Tempo / Potência) & Marca Atual */}
                <div className="bg-orange-50/50 dark:bg-orange-950/25 p-4 rounded-xl border border-orange-200 dark:border-orange-500/35 space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="text-[11px] font-['IBM_Plex_Mono'] font-bold text-[#EA580C] dark:text-orange-400 uppercase tracking-wider">
                      {L('OBJETIVO PRINCIPAL & NÍVEL ATUAL (USADO PELA IA PARA CALCULAR RITMOS)', 'PRIMARY GOAL & CURRENT LEVEL (USED BY AI TO SET PACES)', 'OBJETIVO PRINCIPAL Y NIVEL ACTUAL (USADO POR IA PARA RITMOS)')}
                    </span>
                    <span className="text-[10px] font-['IBM_Plex_Mono'] text-slate-500 dark:text-slate-400">
                      {schema.id === 'MULTISPORT'
                        ? L('Ex: Fechar 70.3 em 5h 15m • Último Olímpico em 2h 30m', 'e.g. Finish 70.3 in 5h 15m • Last Olympic 2h 30m', 'Ej: Terminar 70.3 en 5h 15m • Último Olímpico 2h 30m')
                        : L('Ex: Meta 20:00 nos 5km • Já corro em 22:00', 'e.g. Goal 20:00 5K • Current 5K 22:00', 'Ej: Meta 20:00 en 5km • Actual 22:00')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-['IBM_Plex_Mono']">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                        {L('Tipo de Objetivo Principal', 'Primary Goal Type', 'Tipo de Objetivo Principal')}
                      </label>
                      <select
                        value={goalMetricType}
                        onChange={(e) => setGoalMetricType(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold text-[#111827] dark:text-white"
                      >
                        <option value="TIME">{L('Tempo Alvo (ex: 20:00 ou 5h15)', 'Target Time (e.g. 20:00 or 5h15)', 'Tiempo Objetivo (ej: 20:00 o 5h15)')}</option>
                        <option value="PACE">{L('Pace Alvo (ex: 04:00 /km)', 'Target Pace (e.g. 04:00 /km)', 'Ritmo Objetivo (ej: 04:00 /km)')}</option>
                        <option value="POWER_SPEED">{L('Potência / Vel. (ex: 260 W)', 'Power / Speed (e.g. 260 W)', 'Potencia / Vel. (ej: 260 W)')}</option>
                        <option value="FINISH">{L('Completar / Performance', 'Finish / Performance', 'Completar / Rendimiento')}</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                        {goalMetricType === 'PACE'
                          ? L('Pace Alvo na Prova', 'Target Race Pace', 'Ritmo Objetivo en Carrera')
                          : goalMetricType === 'POWER_SPEED'
                            ? L('Potência / Velocidade Alvo', 'Target Power / Speed', 'Potencia / Velocidad Objetivo')
                            : goalMetricType === 'FINISH'
                              ? L('Meta Adicional (Opcional)', 'Extra Goal (Optional)', 'Meta Adicional (Opcional)')
                              : L('Tempo Alvo na Prova *', 'Target Finish Time *', 'Tiempo Objetivo *')}
                      </label>
                      <input
                        type="text"
                        value={goalTargetValue}
                        onChange={(e) => setGoalTargetValue(e.target.value)}
                        placeholder={
                          goalMetricType === 'PACE'
                            ? L('Ex: 04:00 /km', 'e.g. 04:00 /km', 'Ej: 04:00 /km')
                            : goalMetricType === 'POWER_SPEED'
                              ? L('Ex: 260 W ou 34 km/h', 'e.g. 260 W or 34 km/h', 'Ej: 260 W o 34 km/h')
                              : goalMetricType === 'FINISH'
                                ? L('Ex: Completar bem sem quebrar', 'e.g. Finish strong comfortably', 'Ej: Terminar fuerte sin fatiga')
                                : schema.id === 'MULTISPORT'
                                  ? L('Ex: 5h 15m (ou 2h 20m)', 'e.g. 5h 15m (or 2h 20m)', 'Ej: 5h 15m (o 2h 20m)')
                                  : L('Ex: 20:00 (ou 1:45:00)', 'e.g. 20:00 (or 1:45:00)', 'Ej: 20:00 (o 1:45:00)')
                        }
                        className="w-full px-3 py-2 bg-white dark:bg-[#0B1120] border border-orange-300 dark:border-orange-500/50 rounded-lg text-xs font-bold text-[#EA580C] dark:text-orange-300 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                        {L('Sua Marca / Ritmo Atual Hoje', 'Your Current Mark / Pace Today', 'Tu Marca / Ritmo Actual Hoy')}
                      </label>
                      <input
                        type="text"
                        value={currentBaselineValue}
                        onChange={(e) => setCurrentBaselineValue(e.target.value)}
                        placeholder={
                          goalMetricType === 'PACE'
                            ? L('Ex: 04:24 /km', 'e.g. 04:24 /km', 'Ej: 04:24 /km')
                            : goalMetricType === 'POWER_SPEED'
                              ? L('Ex: 225 W ou 30 km/h', 'e.g. 225 W or 30 km/h', 'Ej: 225 W o 30 km/h')
                              : schema.id === 'MULTISPORT'
                                ? L('Ex: 5h 40m ou Olímpico 2h35', 'e.g. 5h 40m or Olympic 2h35', 'Ej: 5h 40m u Olímpico 2h35')
                                : L('Ex: 22:00 (ou 04:24 /km)', 'e.g. 22:00 (or 04:24 /km)', 'Ej: 22:00 (o 04:24 /km)')
                        }
                        className="w-full px-3 py-2 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                      {L('Instruções Extras para o Treinador IA (Opcional)', 'Extra Instructions for AI Coach (Optional)', 'Instrucciones Extra para el Entrenador IA (Opcional)')}
                    </label>
                    <input
                      type="text"
                      value={coachPromptNotes}
                      onChange={(e) => setCoachPromptNotes(e.target.value)}
                      placeholder={L('Ex: Foco na transição bike-corrida aos sábados; natação em piscina de 25m.', 'e.g. Focus on bike-to-run brick Saturdays; 25m pool swim.', 'Ej: Enfoque en transición bici-carrera los sábados; piscina de 25m.')}
                      className="w-full px-3 py-2 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                    />
                  </div>
                </div>

                {/* Frequência Semanal + Prioridade */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="md:col-span-8">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1">
                      {L('Disponibilidade máxima semanal (dias livres para treinar) *', 'Max weekly availability (training days) *', 'Disponibilidad máxima semanal (días para entrenar) *')}
                    </label>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">
                      {L('A IA dosará quantos dias treinar e onde encaixar descanso conforme seu nível, modalidade e anamnese.', 'AI will balance training days and rest days according to your level, sport, and health intake.', 'La IA ajustará los días de entrenamiento y descanso según tu nivel, modalidad y anamnesis.')}
                    </p>
                    <div className="flex flex-wrap gap-2 font-['IBM_Plex_Mono']">
                      {[1, 2, 3, 4, 5, 6, 7].map((freq) => (
                        <button
                          type="button"
                          key={freq}
                          onClick={() => setWeeklyFrequencyDays(freq)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                            weeklyFrequencyDays === freq
                              ? 'bg-[#F97316] text-white border-[#F97316] shadow-sm'
                              : 'bg-slate-50 dark:bg-[#1E293B] hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                          }`}
                        >
                          {L(`Até ${freq}x / sem`, `Up to ${freq}x / wk`, `Hasta ${freq}x / sem`)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="md:col-span-4">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-2">
                      {L('Prioridade do Evento', 'Event Priority', 'Prioridad del Evento')}
                    </label>
                    <select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold font-['IBM_Plex_Mono'] text-[#111827] dark:text-white"
                    >
                      <option value="A">{L('Prova A (Objetivo Principal)', 'A Race (Primary Goal)', 'Carrera A (Objetivo Principal)')}</option>
                      <option value="B">{L('Prova B (Preparatória)', 'B Race (Tune-up)', 'Carrera B (Preparatoria)')}</option>
                      <option value="C">{L('Prova C (Treino / Controle)', 'C Race (Training / Test)', 'Carrera C (Control / Entreno)')}</option>
                    </select>
                  </div>
                </div>

                {/* Periodization Model & Post-Race Transition */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-4">
                  <div className="md:col-span-7">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-2">
                      {L('Modelo de Periodização (Macrociclo)', 'Periodization Model (Macrocycle)', 'Modelo de Periodización (Macrociclo)')}
                    </label>
                    <select
                      value={periodizationModel}
                      onChange={(e) => setPeriodizationModel(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-[#111827] dark:text-white"
                    >
                      <option value="AUTO">{L('Inteligente (Automático pela distância & nível)', 'Smart (Automatic by distance & level)', 'Inteligente (Automático según distancia y nivel)')}</option>
                      <option value="LINEAR">{L('Linear Clássica (Volume alto → Velocidade perto da prova)', 'Classic Linear (High volume → Race-specific speed)', 'Lineal Clásica (Alto volumen → Velocidad pre-carrera)')}</option>
                      <option value="REVERSE_LINEAR">{L('Linear Reversa (Qualidade cedo → Volume longo / Maratona)', 'Reverse Linear (Early speed → Long volume / Marathon)', 'Lineal Inversa (Calidad temprana → Volumen largo)')}</option>
                      <option value="BLOCK">{L('Em Blocos (Foco concentrado de 2–4 sem por capacidade)', 'Block Periodization (2–4 wk focused blocks)', 'Por Bloques (Foco concentrado de 2–4 sem)')}</option>
                      <option value="UNDULATING">{L('Ondulatória (Alternância semanal p/ várias provas)', 'Undulating (Weekly rotation for multiple races)', 'Ondulante (Alternancia semanal para varias carreras)')}</option>
                    </select>
                  </div>

                  <div className="md:col-span-5">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-2">
                      {L('Transição Pós-Prova (Recuperação Ativa)', 'Post-Race Transition (Active Recovery)', 'Transición Post-Carrera (Recuperación)')}
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { val: 0, label: L('Sem', 'None', 'Sin') },
                        { val: 1, label: L('1 sem', '1 wk', '1 sem') },
                        { val: 2, label: L('2 sem', '2 wks', '2 sem') }
                      ].map((opt) => (
                        <button
                          key={opt.val}
                          type="button"
                          onClick={() => setTransitionWeeks(opt.val)}
                          className={`py-2 px-2 rounded-xl text-xs font-bold font-['IBM_Plex_Mono'] border transition-all cursor-pointer ${
                            transitionWeeks === opt.val
                              ? 'bg-[#111827] dark:bg-[#F97316] text-white border-[#111827] dark:border-[#F97316] shadow-xs'
                              : 'bg-slate-50 dark:bg-[#1E293B] text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Existing Events List */}
              {existingEvents.length > 0 && (
                <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5 shadow-xs">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      {L('EVENTOS CADASTRADOS', 'REGISTERED EVENTS', 'EVENTOS REGISTRADOS')} ({existingEvents.length})
                    </div>
                    <span className="text-[10px] font-['IBM_Plex_Mono'] text-slate-400 dark:text-slate-500">
                      {L('Clique em "Redefinir" para ajustar treinos futuros com base no histórico real', 'Click "Replan" to adapt upcoming workouts based on actual history', 'Haz clic en "Redefinir" para ajustar próximos entrenamientos')}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {existingEvents.map((ev) => (
                      <div key={ev.id} className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-bold font-['Outfit'] text-[#111827] dark:text-white truncate">{ev.title}</div>
                          <div className="text-[10px] font-['IBM_Plex_Mono'] text-slate-500 dark:text-slate-400">
                            {formatDateBr(ev.targetDate)} • {ev.daysRemaining} {L('dias', 'days', 'días')} • {ev.subtitle}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEventWorkouts(ev)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 dark:hover:bg-slate-600 text-white font-bold text-[11px] font-['Outfit'] flex items-center gap-1 transition cursor-pointer"
                            title={L('Ver todos os treinos passados, executados e futuros deste evento', 'View all past, completed, and future workouts for this event', 'Ver todos los entrenamientos pasados, hechos y futuros')}
                          >
                            <Calendar className="w-3 h-3" />
                            <span>{L('Ver Treinos', 'Workouts', 'Ver Entrenos')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openReplanForEvent(ev, 'form')}
                            className="px-2.5 py-1.5 rounded-lg bg-orange-50 dark:bg-orange-500/15 hover:bg-orange-100 dark:hover:bg-orange-500/25 text-[#C2410C] dark:text-orange-300 border border-orange-200 dark:border-orange-500/40 font-bold text-[11px] font-['Outfit'] flex items-center gap-1 transition cursor-pointer"
                            title={L('Recalcular apenas os próximos treinos não realizados considerando seu histórico real', 'Recalculate upcoming uncompleted workouts using your history', 'Recalcular próximos entrenamientos según tu historial')}
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>{L('Redefinir', 'Replan', 'Redefinir')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteEvent(ev)}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded cursor-pointer"
                            title={L('Excluir evento', 'Delete event', 'Eliminar evento')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1E293B] hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs transition cursor-pointer text-center"
                >
                  {L('Cancelar', 'Cancel', 'Cancelar')}
                </button>

                <button
                  type="submit"
                  disabled={generating}
                  className="w-full sm:w-auto justify-center bg-[#F97316] hover:bg-[#EA580C] text-white font-extrabold font-['Outfit'] py-3 px-6 rounded-xl transition flex items-center gap-2 shadow-md hover:shadow-lg disabled:opacity-50 cursor-pointer"
                >
                  {generating ? (
                    <>
                      <span className="animate-spin">⟳</span>
                      <span>{L('Treinador IA montando planilha...', 'AI Coach building plan...', 'Entrenador IA armando el plan...')}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>{L('Gerar Planejamento com Treinador IA', 'Generate Plan with AI Coach', 'Generar Plan con Entrenador IA')}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : step === 'event-workouts' && eventWorkoutsTarget ? (
            <div className="space-y-4">
              {(() => {
                const ev = eventWorkoutsData?.event || eventWorkoutsTarget;
                const summary = eventWorkoutsData?.summary || {};
                const pct = Math.min(100, Math.round(ev.completionPct || 0));
                const execCount = ev.completedWorkoutsCount ?? ((summary.completedCount || 0) + (summary.partialCount || 0));
                const totalCount = ev.totalWorkoutsCount ?? summary.totalCount ?? 0;
                const missedTotal = (summary.missedCount || 0) + (summary.overduePlannedCount || 0);
                const todayIso = eventWorkoutsData?.today || new Date().toISOString().split('T')[0];
                const rawCountdown = ev.targetDate && todayIso
                  ? Math.round((new Date(`${ev.targetDate}T12:00:00`) - new Date(`${todayIso}T12:00:00`)) / 86400000)
                  : ev.daysRemaining;
                const daysBadge = rawCountdown == null
                  ? ''
                  : rawCountdown < 0
                    ? `${L('Há', '', 'Hace')} ${Math.abs(rawCountdown)}d${lang === 'en' ? ' ago' : ''}`
                    : rawCountdown === 0
                      ? L('Hoje!', 'Today!', '¡Hoy!')
                      : L(`Faltam ${rawCountdown}d`, `${rawCountdown}d left`, `Faltan ${rawCountdown}d`);

                return (
                  <>
                    {/* Event Overview Banner + Replan Button */}
                    <div className="bg-[#111827] text-white p-4 sm:p-5 rounded-2xl border border-slate-800 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-[#F97316] uppercase tracking-wider">
                              {L('EVENTO ALVO • CICLO COMPLETO', 'TARGET EVENT • FULL CYCLE', 'EVENTO OBJETIVO • CICLO COMPLETO')}
                            </span>
                            {daysBadge && (
                              <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold bg-slate-800 border border-slate-700 text-slate-200 px-2 py-0.5 rounded-md">
                                {daysBadge}
                              </span>
                            )}
                            {eventWorkoutsData?.periodizationModelLabel && (
                              <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold bg-[#F97316]/20 border border-[#F97316]/40 text-orange-300 px-2 py-0.5 rounded-md">
                                {eventWorkoutsData.periodizationModelLabel}
                              </span>
                            )}
                          </div>
                          <h3 className="text-xl font-extrabold font-['Outfit'] truncate">{ev.title}</h3>
                          <p className="text-xs text-slate-300 font-['IBM_Plex_Mono']">
                            {L('Prova', 'Race', 'Carrera')}: {formatDateBr(ev.targetDate)} {ev.subtitle ? `• ${ev.subtitle}` : ''} • {execCount}/{totalCount} {L('treinos concluídos', 'workouts completed', 'entrenamientos completados')} ({pct}%)
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setStep('form')}
                            className="px-3 py-2 rounded-xl border border-slate-600 text-xs font-bold text-slate-200 hover:bg-slate-800 transition flex items-center gap-1.5 cursor-pointer"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            {L('Voltar aos Eventos', 'Back to Events', 'Volver a Eventos')}
                          </button>
                          <button
                            type="button"
                            onClick={() => openReplanForEvent(ev, 'event-workouts')}
                            className="px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white font-extrabold font-['Outfit'] text-xs flex items-center gap-1.5 shadow-md transition cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>{L('Redefinir Próximos Treinos', 'Replan Upcoming Workouts', 'Redefinir Próximos Entrenos')}</span>
                          </button>
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="space-y-1">
                        <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#F97316] via-amber-400 to-emerald-500 transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-[11px] font-['IBM_Plex_Mono'] text-slate-400">
                          <span>{(ev.executedDistanceKm || 0).toFixed(1)} / {(ev.totalPlannedDistanceKm || 0).toFixed(1)} km {L('executados', 'logged', 'realizados')}</span>
                          <span>{pct}% {L('concluído', 'done', 'completado')}</span>
                        </div>
                      </div>
                    </div>

                    {/* Macrocycle Timeline */}
                    {eventWorkoutsData?.macrocycleTimeline?.phases?.length > 0 && (
                      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-2 shadow-xs">
                        <div className="flex items-center justify-between text-[11px] font-['IBM_Plex_Mono']">
                          <span className="font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">
                            {L('Mesociclos do Evento', 'Event Mesocycles', 'Mesociclos del Evento')} ({eventWorkoutsData.macrocycleTimeline.totalWeeks} {L('sem', 'wks', 'sem')})
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">{eventWorkoutsData.macrocycleTimeline.modelLabel}</span>
                        </div>
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                          {eventWorkoutsData.macrocycleTimeline.phases.map((ph) => {
                            const tone = ph.key === 'BASE'
                              ? 'bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800/60 text-sky-900 dark:text-sky-200'
                              : ph.key === 'SPECIFIC'
                                ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200'
                                : ph.key === 'TAPER'
                                  ? 'bg-orange-50 dark:bg-orange-950/50 border-orange-300 dark:border-orange-500/50 text-orange-950 dark:text-orange-200'
                                  : 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200';
                            return (
                              <div
                                key={ph.key}
                                className={`rounded-lg border px-2.5 py-1.5 ${tone} ${ph.active ? 'ring-2 ring-[#F97316]/60' : 'opacity-85'}`}
                              >
                                <div className="flex items-center justify-between text-[10px] font-['IBM_Plex_Mono'] font-bold uppercase">
                                  <span>{ph.label}</span>
                                  <span>{L('Sem', 'Wk', 'Sem')} {ph.startWeek}–{ph.endWeek}</span>
                                </div>
                                <div className="text-[11px] opacity-85 truncate" title={ph.focus}>{ph.focus}</div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Clickable KPI Filter Summary */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 font-['IBM_Plex_Mono']">
                      {[
                        { id: 'ALL', label: L('Todos', 'All', 'Todos'), count: summary.totalCount || 0, activeCls: 'bg-[#111827] dark:bg-[#F97316] text-white border-[#111827] dark:border-[#F97316]', baseCls: 'bg-white dark:bg-[#111827] text-[#111827] dark:text-white border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-[#1E293B]' },
                        { id: 'COMPLETED', label: L('Realizados', 'Completed', 'Completados'), count: summary.completedCount || 0, activeCls: 'bg-emerald-700 text-white border-emerald-700', baseCls: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-950/60' },
                        { id: 'PARTIAL', label: L('Parciais', 'Partial', 'Parciales'), count: summary.partialCount || 0, activeCls: 'bg-amber-600 text-white border-amber-600', baseCls: 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60 hover:bg-amber-100 dark:hover:bg-amber-950/60' },
                        { id: 'MISSED', label: L('Não Feitos / Venc.', 'Missed / Overdue', 'No Hechos / Venc.'), count: missedTotal, activeCls: 'bg-rose-600 text-white border-rose-600', baseCls: 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800/60 hover:bg-rose-100 dark:hover:bg-rose-950/60' },
                        { id: 'FUTURE', label: L('Futuros Planej.', 'Future Planned', 'Futuros Planif.'), count: summary.futurePlannedCount || 0, activeCls: 'bg-cyan-700 text-white border-cyan-700', baseCls: 'bg-cyan-50 dark:bg-cyan-950/40 text-cyan-800 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800/60 hover:bg-cyan-100 dark:hover:bg-cyan-950/60 col-span-2 sm:col-span-1' }
                      ].map((card) => (
                        <button
                          key={card.id}
                          type="button"
                          onClick={() => setEventStatusFilter(card.id)}
                          className={`rounded-xl border p-2.5 text-center transition cursor-pointer ${
                            eventStatusFilter === card.id ? card.activeCls : card.baseCls
                          }`}
                        >
                          <div className="text-[10px] font-bold uppercase">{card.label}</div>
                          <div className="text-lg font-black">{card.count}</div>
                        </button>
                      ))}
                    </div>

                    {/* Time Horizon Tabs & Search */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white dark:bg-[#111827] p-3 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
                      <div className="flex flex-wrap items-center gap-1.5 font-['IBM_Plex_Mono'] text-[11px]">
                        {[
                          { id: 'ALL', label: `${L('Todos', 'All', 'Todos')} (${summary.totalCount || 0})` },
                          { id: 'PAST', label: `${L('Passados', 'Past', 'Pasados')} (${summary.pastCount || 0})` },
                          { id: 'FUTURE', label: `${L('Hoje & Futuros', 'Today & Future', 'Hoy y Futuros')} (${summary.futureCount || 0})` }
                        ].map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setEventTimeFilter(tab.id)}
                            className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                              eventTimeFilter === tab.id
                                ? 'bg-[#111827] dark:bg-[#F97316] text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>

                      <input
                        type="text"
                        value={eventSearchQuery}
                        onChange={(e) => setEventSearchQuery(e.target.value)}
                        placeholder={L('Buscar por título, modalidade ou data...', 'Search by title, sport or date...', 'Buscar por título, deporte o fecha...')}
                        className="px-3 py-1.5 bg-slate-50 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#F97316] sm:w-64"
                      />
                    </div>

                    {/* Full Chronological Workouts List */}
                    <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
                      {loadingEventWorkouts ? (
                        <div className="p-8 text-center text-xs font-['IBM_Plex_Mono'] text-slate-500 dark:text-slate-400">
                          ⟳ {L('Carregando todos os treinos do evento...', 'Loading all event workouts...', 'Cargando todos los entrenamientos del evento...')}
                        </div>
                      ) : filteredEventWorkouts.length === 0 ? (
                        <div className="p-8 text-center text-xs font-['IBM_Plex_Mono'] text-slate-500 dark:text-slate-400">
                          {L('Nenhum treino encontrado para o filtro selecionado.', 'No workouts found for the selected filter.', 'No se encontraron entrenamientos para este filtro.')}
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[420px] overflow-y-auto">
                          {filteredEventWorkouts.map((w) => {
                            const wSchema = getModalitySchema(w.modality);
                            const st = (w.status || 'PLANNED').toUpperCase();
                            const isPast = w.date && w.date < todayIso;
                            const isToday = w.date === todayIso;
                            const isOverdue = st === 'PLANNED' && isPast;

                            const statusBadge = st === 'COMPLETED'
                              ? { text: L('REALIZADO', 'COMPLETED', 'COMPLETADO'), cls: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60' }
                              : st === 'PARTIAL'
                                ? { text: L('PARCIAL', 'PARTIAL', 'PARCIAL'), cls: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60' }
                                : st === 'MISSED'
                                  ? { text: L('NÃO REALIZADO', 'MISSED', 'NO REALIZADO'), cls: 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800/60' }
                                  : isOverdue
                                    ? { text: L('VENCIDO', 'OVERDUE', 'VENCIDO'), cls: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60' }
                                    : { text: L('PLANEJADO', 'PLANNED', 'PLANIFICADO'), cls: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700' };

                            const distVal = w.actualDistanceKm ?? w.plannedDistanceKm;
                            const minsVal = w.actualDurationMinutes ?? w.plannedDurationMinutes;

                            return (
                              <div
                                key={w.id}
                                onClick={() => onSelectWorkout?.(w)}
                                className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition ${
                                  onSelectWorkout ? 'hover:bg-orange-50/50 dark:hover:bg-orange-500/10 cursor-pointer' : 'hover:bg-slate-50 dark:hover:bg-[#1E293B]'
                                } ${isToday ? 'bg-orange-50/30 dark:bg-orange-500/10 border-l-4 border-l-[#F97316]' : ''}`}
                              >
                                <div className="flex items-start gap-3 min-w-0">
                                  <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#1E293B]">
                                    <GoogleIcon name={wSchema.icon} className="w-4 h-4 text-[#111827] dark:text-slate-100" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="text-[11px] font-['IBM_Plex_Mono'] font-bold text-slate-500 dark:text-slate-400">
                                        {formatDateBr(w.date)}
                                      </span>
                                      {isToday && (
                                        <span className="text-[9px] font-['IBM_Plex_Mono'] font-extrabold px-1.5 py-0.5 rounded bg-[#F97316] text-white">
                                          {L('HOJE', 'TODAY', 'HOY')}
                                        </span>
                                      )}
                                      {!isToday && (
                                        <span className={`text-[9px] font-['IBM_Plex_Mono'] font-bold px-1.5 py-0.5 rounded ${
                                          isPast ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400' : 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300'
                                        }`}>
                                          {isPast ? L('PASSADO', 'PAST', 'PASADO') : L('FUTURO', 'UPCOMING', 'FUTURO')}
                                        </span>
                                      )}
                                      <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-600 dark:text-slate-400 uppercase">
                                        {getSchemaGroupLabel(wSchema.id, lang)}
                                      </span>
                                    </div>
                                    <div className="font-bold font-['Outfit'] text-sm text-[#111827] dark:text-white truncate">
                                      {w.title}
                                    </div>
                                    {(w.stage2Desc || w.systemDiagnosis) && (
                                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                                        {w.stage2Desc || w.systemDiagnosis}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 flex-wrap shrink-0 pl-12 sm:pl-0 font-['IBM_Plex_Mono'] text-[11px]">
                                  {distVal != null && (
                                    <span className="bg-cyan-50 dark:bg-cyan-950/50 text-cyan-800 dark:text-cyan-300 font-bold px-2 py-0.5 rounded">
                                      {wSchema.id === 'SWIMMING' ? `${Math.round(distVal * 1000)}m` : `${Number(distVal).toFixed(1)} km`}
                                    </span>
                                  )}
                                  {minsVal != null && (
                                    <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold px-2 py-0.5 rounded">
                                      {minsVal}m
                                    </span>
                                  )}
                                  {w.plannedHeartRateZone && (
                                    <span className="bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-bold px-2 py-0.5 rounded">
                                      {w.plannedHeartRateZone}
                                    </span>
                                  )}
                                  <span className={`px-2 py-0.5 rounded-md border font-extrabold text-[10px] ${statusBadge.cls}`}>
                                    {statusBadge.text}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>
          ) : step === 'replan' && replanEvent ? (
            <form onSubmit={handleGenerateReplanPreview} className="space-y-4">
              {/* Target Event Banner */}
              <div className="bg-[#111827] text-white p-4 sm:p-5 rounded-2xl border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-[#F97316] uppercase tracking-wider">
                    {L('EVENTO SELECIONADO PARA REPLANEJAMENTO', 'EVENT SELECTED FOR REPLANNING', 'EVENTO SELECCIONADO PARA REPLANIFICACIÓN')}
                  </div>
                  <h3 className="text-lg sm:text-xl font-extrabold font-['Outfit'] mt-0.5">{replanEvent.title}</h3>
                  <p className="text-xs text-slate-300 font-['IBM_Plex_Mono']">
                    {L('Prova', 'Race', 'Carrera')}: {formatDateBr(replanEvent.targetDate)} • {replanEvent.daysRemaining} {L('dias restantes', 'days left', 'días restantes')} • {replanEvent.subtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(replanOriginStep === 'event-workouts' && eventWorkoutsTarget ? 'event-workouts' : 'form')}
                  className="px-3 py-1.5 rounded-lg border border-slate-600 text-xs font-bold text-slate-200 hover:bg-slate-800 transition flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  {replanOriginStep === 'event-workouts' ? L('Voltar aos Treinos', 'Back to Workouts', 'Volver a Entrenos') : L('Voltar aos Eventos', 'Back to Events', 'Volver a Eventos')}
                </button>
              </div>

              {/* Historical Execution X-Ray */}
              <div className="bg-white dark:bg-[#111827] p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    {L('RAIO-X DO HISTÓRICO REALIZADO (O QUE A IA VAI CONSIDERAR)', 'TRAINING HISTORY X-RAY (WHAT AI WILL CONSIDER)', 'RADIOGRAFÍA DEL HISTORIAL (LO QUE LA IA CONSIDERARÁ)')}
                  </div>
                  {replanSummary?.adaptationLabel && (
                    <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold px-2.5 py-0.5 rounded-full bg-orange-50 dark:bg-orange-500/15 text-[#C2410C] dark:text-orange-300 border border-orange-200 dark:border-orange-500/40">
                      {L('Estratégia Sugerida:', 'Suggested Strategy:', 'Estrategia Sugerida:')} {replanSummary.adaptationLabel}
                    </span>
                  )}
                </div>

                {loadingReplanSummary ? (
                  <div className="p-4 text-center text-xs font-['IBM_Plex_Mono'] text-slate-500 dark:text-slate-400">
                    {L('Analisando treinos realizados, parciais e atrasados deste evento...', 'Analyzing completed, partial, and missed workouts for this event...', 'Analizando entrenamientos realizados, parciales y pendientes...')}
                  </div>
                ) : replanSummary ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 font-['IBM_Plex_Mono']">
                      <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-xl p-2.5 text-center">
                        <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase">{L('Realizados', 'Completed', 'Completados')}</div>
                        <div className="text-lg font-black text-emerald-800 dark:text-emerald-200">{replanSummary.completedCount}</div>
                      </div>
                      <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl p-2.5 text-center">
                        <div className="text-[10px] font-bold text-amber-700 dark:text-amber-400 uppercase">{L('Parciais', 'Partial', 'Parciales')}</div>
                        <div className="text-lg font-black text-amber-800 dark:text-amber-200">{replanSummary.partialCount}</div>
                      </div>
                      <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-xl p-2.5 text-center">
                        <div className="text-[10px] font-bold text-rose-700 dark:text-rose-400 uppercase">{L('Perdidos / Vencidos', 'Missed / Overdue', 'Perdidos / Vencidos')}</div>
                        <div className="text-lg font-black text-rose-800 dark:text-rose-200">
                          {(replanSummary.explicitMissedCount || 0) + (replanSummary.overduePlannedCount || 0)}
                        </div>
                      </div>
                      <div className="bg-slate-50 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-center">
                        <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">{L('Aderência', 'Adherence', 'Adherencia')}</div>
                        <div className="text-lg font-black text-[#111827] dark:text-white">{replanSummary.adherencePct}%</div>
                      </div>
                      <div className="bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-800/60 rounded-xl p-2.5 text-center col-span-2 sm:col-span-1">
                        <div className="text-[10px] font-bold text-cyan-800 dark:text-cyan-300 uppercase">{L('Futuros a Redefinir', 'Future to Replan', 'Futuros a Redefinir')}</div>
                        <div className="text-lg font-black text-cyan-900 dark:text-cyan-200">{replanSummary.futurePlannedCount}</div>
                      </div>
                    </div>

                    {replanSummary.detectedSignals?.length > 0 && (
                      <div className="bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl p-3 text-xs text-amber-950 dark:text-amber-200 space-y-1">
                        <div className="font-bold font-['IBM_Plex_Mono'] text-[10px] uppercase text-amber-800 dark:text-amber-300">
                          {L('Sinais detectados nos treinos anteriores:', 'Signals detected in prior workouts:', 'Señales detectadas en entrenamientos anteriores:')}
                        </div>
                        <ul className="list-disc pl-5 space-y-0.5">
                          {replanSummary.detectedSignals.map((sig, idx) => (
                            <li key={idx}>{sig}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <p className="text-xs text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl p-3 leading-relaxed">
                      {replanSummary.adaptationDiagnosis}
                    </p>
                  </div>
                ) : null}
              </div>

              {/* Replan Parameters */}
              <div className="bg-white dark:bg-[#111827] p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4 shadow-xs">
                <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5 text-[#F97316]" />
                  {L('CONFIGURAÇÃO DA REDEFINIÇÃO', 'REPLANNING SETTINGS', 'CONFIGURACIÓN DE REDEFINICIÓN')}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1">
                      {L('Redefinir treinos a partir de *', 'Replan workouts starting from *', 'Redefinir entrenamientos desde *')}
                    </label>
                    <input
                      type="date"
                      min={new Date().toISOString().split('T')[0]}
                      max={replanEvent.targetDate}
                      value={replanFromDate}
                      onChange={(e) => {
                        setReplanFromDate(e.target.value);
                        loadReplanSummary(replanEvent.id, e.target.value);
                      }}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-semibold text-[#111827] dark:text-white focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                      required
                    />
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 font-['IBM_Plex_Mono'] mt-1">
                      {L('Treinos já realizados, parciais ou anteriores a esta data serão 100% preservados.', 'Completed, partial, or earlier workouts before this date remain 100% preserved.', 'Los entrenamientos realizados, parciales o anteriores a esta fecha se conservan 100%.')}
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1">
                      {L('Frequência semanal daqui pra frente', 'Weekly frequency going forward', 'Frecuencia semanal en adelante')}
                    </label>
                    <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                      {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                        <button
                          type="button"
                          key={d}
                          onClick={() => setReplanFrequency(d)}
                          className={`min-h-[44px] py-2 rounded-xl text-xs font-['IBM_Plex_Mono'] font-bold border transition cursor-pointer ${
                            replanFrequency === d
                              ? 'bg-[#111827] dark:bg-[#F97316] text-[#F97316] dark:text-white border-slate-800 dark:border-[#F97316] ring-2 ring-[#F97316]'
                              : 'bg-slate-50 dark:bg-[#1E293B] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                          }`}
                        >
                          {d}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
                    {L('Motivo / Como você está se sentindo? (para a IA adaptar carga e ritmo)', 'Reason / How are you feeling? (AI adapts load & pace)', 'Motivo / ¿Cómo te sientes? (la IA adapta carga y ritmo)')}
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {[
                      { val: 'Fiquei doente / gripado nos últimos dias', label: L('Fiquei doente / gripado nos últimos dias', 'Sick / flu over the last few days', 'Estuve enfermo / resfriado estos días') },
                      { val: 'Viajei e perdi treinos da semana', label: L('Viajei e perdi treinos da semana', 'Traveled and missed workouts this week', 'Viajé y perdí sesiones de la semana') },
                      { val: 'Senti fadiga muscular / não rendi bem', label: L('Senti fadiga muscular / não rendi bem', 'Muscle fatigue / underperformed', 'Fatiga muscular / bajo rendimiento') },
                      { val: 'Leve desconforto / dor articular', label: L('Leve desconforto / dor articular', 'Mild joint discomfort / pain', 'Molestia leve / dolor articular') },
                      { val: 'Estou ótimo e descansado — manter progressão', label: L('Estou ótimo e descansado — manter progressão', 'Feeling great & rested — keep progression', 'Me siento genial — mantener progresión') }
                    ].map((quick) => (
                      <button
                        type="button"
                        key={quick.val}
                        onClick={() => setReplanNotes(quick.val)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
                          replanNotes === quick.val
                            ? 'bg-[#F97316] text-white border-[#EA580C]'
                            : 'bg-slate-50 dark:bg-[#1E293B] hover:bg-orange-50 dark:hover:bg-orange-500/15 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {quick.label}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    value={replanNotes}
                    onChange={(e) => setReplanNotes(e.target.value)}
                    placeholder={L('Ex: Fiquei 1 semana sem correr por gripe e quero retomar com segurança...', 'e.g. Missed 1 week with a cold and want to ramp back up safely...', 'Ej: Estuve 1 semana sin correr por gripe y quiero retomar seguro...')}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 font-medium cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={markOverdueAsMissed}
                    onChange={(e) => setMarkOverdueAsMissed(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600 text-[#F97316] focus:ring-[#F97316]"
                  />
                  <span>{L('Marcar treinos anteriores não realizados (em aberto antes da data de corte) como "Não Realizados"', 'Mark earlier incomplete workouts before the cutoff date as "Missed"', 'Marcar entrenamientos anteriores pendientes como "No Realizados"')}</span>
                </label>
              </div>

              <div className="pt-1 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep('form')}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1E293B] hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs transition cursor-pointer"
                >
                  {L('Voltar', 'Back', 'Volver')}
                </button>

                <button
                  type="submit"
                  disabled={generating}
                  className="w-full sm:w-auto justify-center bg-[#F97316] hover:bg-[#EA580C] text-white font-extrabold font-['Outfit'] py-3 px-6 rounded-xl transition flex items-center gap-2 shadow-md hover:shadow-lg disabled:opacity-50 cursor-pointer"
                >
                  {generating ? (
                    <>
                      <span className="animate-spin">⟳</span>
                      <span>{L('Recalculando com base no histórico...', 'Recalculating from history...', 'Recalculando según historial...')}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>{L('Analisar Histórico & Recalcular Próximos Treinos', 'Analyze History & Replan Upcoming Workouts', 'Analizar Historial y Recalcular Próximos')}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            /* STEP 2: RESUMO DO QUE FOI PLANEJADO -> SALVAR OU CANCELAR */
            <div className="space-y-5">
              {/* Summary Hero Card */}
              <div className="bg-white dark:bg-[#111827] p-5 rounded-2xl border-2 border-[#F97316] space-y-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-[#EA580C] dark:text-orange-400 uppercase tracking-wider">
                      {previewPlan?.isReplan ? L('REPLANEJAMENTO ADAPTATIVO', 'ADAPTIVE REPLANNING', 'REPLANIFICACIÓN ADAPTATIVA') : L('RESUMO DO TREINADOR INTELIGENTE', 'SMART COACH SUMMARY', 'RESUMEN DEL ENTRENADOR IA')} • {previewPlan?.aiProviderUsed}
                    </span>
                    <h3 className="text-xl font-extrabold font-['Outfit'] text-[#111827] dark:text-white mt-0.5">
                      {previewPlan?.eventName} • {formatDateBr(previewPlan?.targetDate)}
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {previewPlan?.periodizationModelLabel && (
                      <span className="bg-orange-100 dark:bg-orange-500/20 text-[#C2410C] dark:text-orange-300 border border-orange-200 dark:border-orange-500/40 text-[11px] font-['IBM_Plex_Mono'] font-bold px-2.5 py-1 rounded-lg">
                        {previewPlan.periodizationModelLabel}
                      </span>
                    )}
                    <span className="bg-[#111827] dark:bg-[#1E293B] text-white text-[11px] font-['IBM_Plex_Mono'] font-bold px-3 py-1 rounded-lg">
                      {previewPlan?.currentPhase}
                    </span>
                  </div>
                </div>

                {previewPlan?.macrocycleTimeline?.phases?.length > 0 && (
                  <div className="bg-slate-50 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-['IBM_Plex_Mono']">
                      <span className="font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">
                        {L('Ciclo & Mesociclos', 'Cycle & Mesocycles', 'Ciclo y Mesociclos')} ({previewPlan.macrocycleTimeline.totalWeeks} {L('sem', 'wks', 'sem')})
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {previewPlan.macrocycleTimeline.modelLabel}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      {previewPlan.macrocycleTimeline.phases.map((ph) => {
                        const tone = ph.key === 'BASE'
                          ? 'bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800/60 text-sky-900 dark:text-sky-200'
                          : ph.key === 'SPECIFIC'
                            ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200'
                            : ph.key === 'TAPER'
                              ? 'bg-orange-50 dark:bg-orange-950/50 border-orange-300 dark:border-orange-500/50 text-orange-950 dark:text-orange-200'
                              : 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200';
                        return (
                          <div
                            key={ph.key}
                            className={`rounded-lg border px-2.5 py-2 ${tone} ${ph.active ? 'ring-2 ring-[#F97316]/60' : ''}`}
                          >
                            <div className="flex items-center justify-between gap-1 text-[10px] font-['IBM_Plex_Mono'] font-bold uppercase">
                              <span>{ph.label}</span>
                              <span>{L('Sem', 'Wk', 'Sem')} {ph.startWeek}–{ph.endWeek}</span>
                            </div>
                            <div className="text-[11px] opacity-85 mt-0.5 leading-snug">
                              {ph.focus}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {previewPlan?.isReplan && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-slate-50 dark:bg-[#1E293B] p-3 rounded-xl border border-slate-200 dark:border-slate-700 font-['IBM_Plex_Mono'] text-xs">
                    <div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase">{L('Estratégia Aplicada', 'Applied Strategy', 'Estrategia Aplicada')}</div>
                      <div className="font-bold text-[#EA580C] dark:text-orange-400">{previewPlan.adaptationLabel}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase">{L('Histórico Preservado', 'History Preserved', 'Historial Preservado')}</div>
                      <div className="font-bold text-emerald-700 dark:text-emerald-400">
                        {(previewPlan.completedCount || 0) + (previewPlan.partialCount || 0)} {L('feitos/parciais', 'done/partial', 'hechos/parciales')}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase">{L('Aderência Lida', 'Measured Adherence', 'Adherencia Leída')}</div>
                      <div className="font-bold text-[#111827] dark:text-white">{previewPlan.adherencePct}%</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase">{L('Carga Inicial', 'Initial Load', 'Carga Inicial')}</div>
                      <div className="font-bold text-cyan-800 dark:text-cyan-300">{previewPlan.initialVolumePct}% {L('da curva', 'of curve', 'de la curva')}</div>
                    </div>
                  </div>
                )}

                <p className="text-sm text-slate-700 dark:text-slate-200 font-['Inter'] leading-relaxed bg-orange-50/60 dark:bg-orange-950/30 border border-orange-200/80 dark:border-orange-500/35 p-3.5 rounded-xl">
                  {previewPlan?.planSummary}
                </p>

                {previewPlan?.goalAnalysisLabel && (
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 dark:bg-[#1E293B] text-white px-4 py-2.5 rounded-xl text-xs font-['IBM_Plex_Mono']">
                    <span className="font-bold text-[#FB923C]">{previewPlan.goalAnalysisLabel}</span>
                    {previewPlan.targetPaceComputed && (
                      <span className="bg-[#F97316] text-white px-2.5 py-0.5 rounded font-extrabold">
                        {L('Ritmo Alvo:', 'Target Pace:', 'Ritmo Objetivo:')} {previewPlan.targetPaceComputed}
                      </span>
                    )}
                  </div>
                )}

                {previewPlan?.dosingRationale && (
                  <div className="bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-xl p-3.5 text-xs text-emerald-950 dark:text-emerald-200 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-['IBM_Plex_Mono'] font-bold">
                      <span className="text-emerald-800 dark:text-emerald-300">
                        {L('DOSAGEM DA IA:', 'AI DOSING:', 'DOSIS DE IA:')} {previewPlan.recommendedSessionsPerWeek} {L('treinos/sem', 'workouts/wk', 'entrenos/sem')} • {previewPlan.restDaysPerWeek} {L('dias de descanso/sem', 'rest days/wk', 'días de descanso/sem')}
                      </span>
                      <span className="text-slate-600 dark:text-slate-400">
                        {L('Disponibilidade informada: até', 'Reported availability: up to', 'Disponibilidad declarada: hasta')} {previewPlan.weeklyFrequencyDays}x/{L('sem', 'wk', 'sem')}
                      </span>
                    </div>
                    <p className="text-xs text-emerald-900/90 dark:text-emerald-200/90 font-['Inter'] leading-relaxed">
                      {previewPlan.dosingRationale}
                    </p>
                  </div>
                )}

                {/* Clinical Alerts from Anamnesis */}
                {previewPlan?.clinicalAlerts?.length > 0 && (
                  <div className={`p-3.5 rounded-xl border text-xs space-y-1 ${
                    previewPlan.restrictedHighIntensity
                      ? 'bg-rose-50 dark:bg-rose-950/45 border-rose-200 dark:border-rose-800/60 text-rose-900 dark:text-rose-200'
                      : 'bg-amber-50 dark:bg-amber-950/45 border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200'
                  }`}>
                    <div className="font-bold flex items-center gap-1.5 font-['IBM_Plex_Mono']">
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      {L('ADAPTAÇÕES DE SEGURANÇA BASEADAS NA SUA ANAMNESE:', 'SAFETY ADAPTATIONS FROM YOUR HEALTH INTAKE:', 'ADAPTACIONES DE SEGURIDAD SEGÚN TU ANAMNESIS:')}
                    </div>
                    <ul className="list-disc pl-6 space-y-0.5">
                      {previewPlan.clinicalAlerts.map((a, idx) => (
                        <li key={idx}>{a}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* 4 Totals Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-['IBM_Plex_Mono']">
                  <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-center">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">{L('TREINOS GERADOS', 'WORKOUTS GENERATED', 'ENTRENOS GENERADOS')}</div>
                    <div className="text-xl font-extrabold text-[#111827] dark:text-white mt-0.5">{previewPlan?.totalWorkouts}</div>
                  </div>
                  <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-center">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase flex items-center justify-center gap-1">
                      <Route className="w-3 h-3 text-cyan-600 dark:text-cyan-400" /> {L('DISTÂNCIA TOTAL', 'TOTAL DISTANCE', 'DISTANCIA TOTAL')}
                    </div>
                    <div className="text-xl font-extrabold text-[#0EA5E9] mt-0.5">{previewPlan?.totalPlannedKm} km</div>
                  </div>
                  <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-center">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase flex items-center justify-center gap-1">
                      <Clock className="w-3 h-3 text-[#F97316]" /> {L('TEMPO TOTAL', 'TOTAL TIME', 'TIEMPO TOTAL')}
                    </div>
                    <div className="text-xl font-extrabold text-[#111827] dark:text-white mt-0.5">
                      {formatMinutesToHours(previewPlan?.totalPlannedMinutes)}
                    </div>
                  </div>
                  <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-center">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase flex items-center justify-center gap-1">
                      <Zap className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> {L('CARGA TOTAL (TSS)', 'TOTAL LOAD (TSS)', 'CARGA TOTAL (TSS)')}
                    </div>
                    <div className="text-xl font-extrabold text-emerald-700 dark:text-emerald-400 mt-0.5">{previewPlan?.totalPlannedTss} pts</div>
                  </div>
                </div>
              </div>

              {/* Weekly Breakdown List of Planned Sessions */}
              <div className="space-y-3">
                <div className="text-xs font-['IBM_Plex_Mono'] font-bold text-slate-600 dark:text-slate-300 uppercase">
                  {L(`CRONOGRAMA PREVISTO (${previewPlan?.totalWorkouts} SESSÕES PRONTAS PARA INSERIR NA PLANILHA)`, `PROPOSED SCHEDULE (${previewPlan?.totalWorkouts} SESSIONS READY TO SAVE)`, `CRONOGRAMA PREVISTO (${previewPlan?.totalWorkouts} SESIONES LISTAS PARA GUARDAR)`)}
                </div>

                {groupedWorkouts.map((grp) => (
                  <div key={grp.weekStart} className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
                    <div className="bg-[#111827] dark:bg-[#1E293B] text-white px-4 py-2 flex items-center justify-between text-xs font-['IBM_Plex_Mono']">
                      <span className="font-bold">{grp.label}</span>
                      <span className="text-[#FB923C] font-bold">{grp.items.length} {L('sessões', 'sessions', 'sesiones')}</span>
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {grp.items.map((w, i) => {
                        const wSchema = getModalitySchema(w.modality);
                        return (
                          <div key={i} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/80 dark:hover:bg-[#1E293B]">
                            <div className="flex items-start gap-3">
                              <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                                <GoogleIcon name={wSchema.modality.icon} className={`w-5 h-5 ${wSchema.categoryMeta.accentText}`} />
                              </div>
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-xs font-['IBM_Plex_Mono'] font-bold text-[#EA580C] dark:text-orange-400">
                                    {formatDateBr(w.date)} ({w.dayOfWeek})
                                  </span>
                                  <span className="text-sm font-bold font-['Outfit'] text-[#111827] dark:text-white">
                                    {w.title}
                                  </span>
                                  <span className="text-[10px] font-['IBM_Plex_Mono'] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded">
                                    {getModalityLabel(wSchema.modality, lang)}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                                  {w.stage2Desc || w.systemDiagnosis}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-3 text-xs font-['IBM_Plex_Mono'] font-bold text-slate-700 dark:text-slate-200 shrink-0 pl-12 sm:pl-0">
                              {w.plannedDistanceKm != null && (
                                <span className="bg-cyan-50 dark:bg-cyan-950/50 text-cyan-800 dark:text-cyan-300 px-2 py-0.5 rounded">
                                  {wSchema.id === 'SWIMMING' ? `${Math.round(w.plannedDistanceKm * 1000)}m` : `${w.plannedDistanceKm}km`}
                                </span>
                              )}
                              {w.plannedDurationMinutes != null && (
                                <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">{w.plannedDurationMinutes}m</span>
                              )}
                              {w.plannedHeartRateZone && (
                                <span className="bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 px-2 py-0.5 rounded">{w.plannedHeartRateZone}</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Explicit SALVAR or CANCELAR Confirmation Bar */}
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 shadow-sm md:sticky md:bottom-4 md:z-20">
                <button
                  type="button"
                  onClick={handleCancelPreview}
                  disabled={saving}
                  className="w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1E293B] hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  {previewPlan?.isReplan ? L('Voltar / Ajustar Replanejamento', 'Back / Adjust Replanning', 'Volver / Ajustar Replanificación') : L('Voltar / Editar Evento', 'Back / Edit Event', 'Volver / Editar Evento')}
                </button>

                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={saving}
                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-rose-300 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-200 font-extrabold text-xs transition cursor-pointer text-center"
                  >
                    {L('CANCELAR', 'CANCEL', 'CANCELAR')}
                  </button>

                  <button
                    type="button"
                    onClick={handleConfirmSave}
                    disabled={saving}
                    className="w-full sm:w-auto justify-center bg-[#F97316] hover:bg-[#EA580C] text-white font-extrabold font-['Outfit'] py-3 px-5 sm:px-6 rounded-xl transition flex items-center gap-2 shadow-md hover:shadow-lg disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? (
                      <>
                        <span className="animate-spin">⟳</span>
                        <span>{previewPlan?.isReplan ? L('Atualizando próximos treinos...', 'Updating upcoming workouts...', 'Actualizando próximos entrenos...') : L('Salvando na planilha...', 'Saving to schedule...', 'Guardando en calendario...')}</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>
                          {previewPlan?.isReplan
                            ? L(`ATUALIZAR PRÓXIMOS TREINOS (${previewPlan?.totalWorkouts} sessões)`, `UPDATE UPCOMING WORKOUTS (${previewPlan?.totalWorkouts} sessions)`, `ACTUALIZAR PRÓXIMOS (${previewPlan?.totalWorkouts} sesiones)`)
                            : L(`SALVAR NA PLANILHA (${previewPlan?.totalWorkouts} treinos)`, `SAVE TO SCHEDULE (${previewPlan?.totalWorkouts} workouts)`, `GUARDAR EN CALENDARIO (${previewPlan?.totalWorkouts} entrenos)`)}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
      </div>
    </div>
  );
}
