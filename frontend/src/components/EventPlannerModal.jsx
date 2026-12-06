import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Trophy,
  Calendar,
  Sparkles,
  Check,
  AlertTriangle,
  ShieldAlert,
  Clock,
  Route,
  Zap,
  Cpu,
  Trash2,
  ArrowLeft,
  KeyRound,
  RefreshCw,
  CheckCircle2
} from './GoogleIcon';
import ModalitySelector from './workout/ModalitySelector';
import GoogleIcon from './GoogleIcon';
import { getModalitySchema } from '../schemas/modalitySchema';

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

export default function EventPlannerModal({ isOpen, onClose, onPlanSaved, athleteId = 1, initialReplanEvent = null, refreshTrigger = 0, onSelectWorkout }) {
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
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [showKeyInput, setShowKeyInput] = useState(false);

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
    if ((parseFloat(multiSwimM) || 0) > 0) parts.push(`${multiSwimM}m Natação`);
    if (bKm > 0) parts.push(`${bKm}km Bike`);
    if (rKm > 0) parts.push(`${rKm}km Corrida`);
    const labelPrefix = fmt ? fmt.label : 'Personalizado';
    const label = parts.length > 0 ? `${labelPrefix} (${parts.join(' + ')})` : labelPrefix;
    return { total, label };
  }, [multiSwimM, multiBikeKm, multiRunKm, multisportFormat]);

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
        throw new Error(data.message || `Erro ao carregar treinos do evento (${res.status})`);
      }
      setEventWorkoutsData(data);
    } catch (err) {
      setError(err.message || 'Falha ao carregar treinos do evento.');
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
          label: `Semana de ${formatDateBr(weekKey)}`,
          items: []
        };
        groups.push(currentGroup);
      }
      currentGroup.items.push(w);
    }
    return groups;
  }, [previewPlan]);

  if (!isOpen) return null;

  const handleGeneratePreview = async (e) => {
    e.preventDefault();
    if (!eventName.trim()) {
      setError('Informe o Nome do Evento.');
      return;
    }
    if (!targetDate) {
      setError('Informe a Data de Realização do evento.');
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
          transitionWeeks,
          geminiApiKey: geminiApiKey.trim() || undefined
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || `Erro ao gerar planejamento (${res.status})`);
      }

      setPreviewPlan(data);
      setStep('preview');
    } catch (err) {
      setError(err.message || 'Falha ao gerar o plano com o Treinador IA.');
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
          markOverdueAsMissed,
          geminiApiKey: geminiApiKey.trim() || undefined
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || `Erro ao recalcular planejamento (${res.status})`);
      }
      setPreviewPlan(data);
      setStep('preview');
    } catch (err) {
      setError(err.message || 'Falha ao recalcular os próximos treinos.');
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
        throw new Error(errData.message || `Erro ao salvar plano (${res.status})`);
      }

      const saved = await res.json();
      onPlanSaved?.(saved);
      onClose();
    } catch (err) {
      setError(err.message || 'Falha ao salvar os treinos na planilha.');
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
    if (!window.confirm(`Excluir o evento "${ev.title}" e seus treinos planejados ainda não realizados?`)) return;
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
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-fade-in">
      <div className="bg-[#F4F6F9] border border-slate-300 w-full max-w-5xl rounded-2xl shadow-2xl overflow-hidden flex flex-col my-auto max-h-[94vh]">
        {/* Header */}
        <div className="bg-[#111827] text-white px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-3 border-b border-[#1F2937]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#F97316]/20 border border-[#F97316] flex items-center justify-center text-[#F97316] shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-bold font-['Outfit'] text-white">
                  {step === 'form'
                    ? 'Cadastrar Evento Esportivo & Treinador IA'
                    : step === 'event-workouts'
                      ? 'Treinos & Progresso do Evento'
                      : step === 'replan'
                        ? 'Redefinir Próximos Treinos do Evento'
                        : previewPlan?.isReplan
                          ? 'Replanejamento Inteligente (Revisão)'
                          : 'Resumo do Planejamento IA (Revisão)'}
                </h2>
                <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold bg-[#F97316] text-white px-2 py-0.5 rounded uppercase">
                  {step === 'form'
                    ? 'GEMINI / EFRA IA'
                    : step === 'event-workouts'
                      ? 'HISTÓRICO & AGENDA'
                      : step === 'replan'
                        ? 'ANÁLISE DE HISTÓRICO'
                        : 'AGUARDANDO CONFIRMAÇÃO'}
                </span>
              </div>
              <p className="text-xs text-slate-400 font-['IBM_Plex_Mono']">
                {step === 'form'
                  ? 'Informe o evento, data, dias/semana e modalidade para o Treinador IA montar a planilha'
                  : step === 'event-workouts'
                    ? 'Acompanhe todos os treinos passados, executados e futuros deste ciclo antes de redefinir'
                    : step === 'replan'
                      ? 'Preserva treinos feitos/parciais e recalcula apenas os próximos treinos com base no realizado'
                      : 'Revise todo o planejamento gerado antes de atualizar a planilha ou voltar'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-lg transition cursor-pointer"
            title="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 sm:space-y-5">
          {error && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {step === 'form' ? (
            <form onSubmit={handleGeneratePreview} className="space-y-5">
              {/* 1. Modalidade PRIMEIRO */}
              <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 space-y-3 shadow-xs">
                <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between flex-wrap gap-2">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#F97316]" />
                    1. MODALIDADE DO EVENTO
                  </span>
                  <span className="text-[11px] font-['Outfit'] font-bold text-slate-700 bg-orange-50 border border-orange-200/80 px-2.5 py-0.5 rounded-full normal-case tracking-normal">
                    Selecionada: <span className="text-[#EA580C]">{schema.modality.label}</span>
                  </span>
                </div>

                <ModalitySelector value={modality} onChange={handleModalityChange} />
              </div>

              {/* 2. Dados do Evento (adaptados à Modalidade escolhida) */}
              <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 space-y-4 shadow-xs">
                <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#F97316]" />
                  2. DADOS DO EVENTO ESPORTIVO
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                  <div className={schema.id === 'MULTISPORT' || schema.id === 'GYM_STRENGTH' ? 'sm:col-span-8' : 'sm:col-span-6'}>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                      Nome do Evento *
                    </label>
                    <input
                      type="text"
                      value={eventName}
                      onChange={(e) => setEventName(e.target.value)}
                      placeholder={
                        schema.id === 'MULTISPORT'
                          ? 'Ex: Ironman 70.3 Floripa, Triathlon Internacional de Santos'
                          : schema.id === 'CYCLING'
                            ? "Ex: L'Étape Brasil, Gran Fondo Pomerode"
                            : schema.id === 'SWIMMING'
                              ? 'Ex: Travessia Marinha 1500m, Campeonato Master'
                              : schema.id === 'GYM_STRENGTH'
                                ? 'Ex: Hyrox São Paulo, Desafio de Condicionamento'
                                : 'Ex: Corrida 5km de Curitiba, Meia Maratona'
                      }
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-[#111827] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                      required
                    />
                  </div>

                  <div className={schema.id === 'MULTISPORT' || schema.id === 'GYM_STRENGTH' ? 'sm:col-span-4' : 'sm:col-span-3'}>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                      Data de Realização *
                    </label>
                    <input
                      type="date"
                      min={new Date().toISOString().split('T')[0]}
                      value={targetDate}
                      onChange={(e) => setTargetDate(e.target.value)}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-[#111827] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                      required
                    />
                  </div>

                  {/* Distância única só aparece para Corrida / Ciclismo / Natação */}
                  {schema.id !== 'MULTISPORT' && schema.id !== 'GYM_STRENGTH' && (
                    <div className="sm:col-span-3">
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                        {schema.id === 'SWIMMING' ? 'Distância (km)' : 'Distância da Prova (km)'}
                      </label>
                      <input
                        type="number"
                        step="0.05"
                        min="0.1"
                        value={eventDistanceKm}
                        onChange={(e) => setEventDistanceKm(e.target.value)}
                        placeholder={schema.id === 'CYCLING' ? 'Ex: 40, 80, 100' : schema.id === 'SWIMMING' ? 'Ex: 1.5, 3' : 'Ex: 5, 10, 21.1'}
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-[#111827] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                      />
                      <div className="flex flex-wrap gap-1 mt-1.5 font-['IBM_Plex_Mono']">
                        {(DISTANCE_PRESETS_BY_GROUP[schema.id] || DISTANCE_PRESETS_BY_GROUP.RUN_WALK).map((preset) => (
                          <button
                            type="button"
                            key={preset.val}
                            onClick={() => setEventDistanceKm(preset.val)}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                              eventDistanceKm === preset.val
                                ? 'bg-[#111827] text-white border-[#111827]'
                                : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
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
                  <div className="bg-cyan-50/50 p-4 rounded-xl border border-cyan-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-['IBM_Plex_Mono'] font-bold text-cyan-800 uppercase tracking-wider">
                        FORMATO & ETAPAS DA PROVA MULTIESPORTE
                      </span>
                      <span className="text-[11px] font-['IBM_Plex_Mono'] font-bold bg-white text-[#111827] px-2.5 py-0.5 rounded border border-cyan-200">
                        Total combinado: {computedMultisport.total} km
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {MULTISPORT_FORMATS.map((fmt) => {
                        const isFmtActive = multisportFormat === fmt.id;
                        return (
                          <button
                            type="button"
                            key={fmt.id}
                            onClick={() => handleSelectMultisportFormat(fmt)}
                            className={`px-3 py-1.5 rounded-xl border text-left transition cursor-pointer ${
                              isFmtActive
                                ? 'bg-[#111827] text-white border-[#111827] shadow-xs'
                                : 'bg-white hover:bg-cyan-50 text-slate-700 border-slate-200'
                            }`}
                          >
                            <div className="text-xs font-bold font-['Outfit']">{fmt.label}</div>
                            <div className={`text-[9px] font-['IBM_Plex_Mono'] ${isFmtActive ? 'text-[#F97316]' : 'text-slate-400'}`}>
                              {fmt.tag}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-['IBM_Plex_Mono']">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                          Natação (metros)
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
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-[#111827]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                          Ciclismo (km)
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
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-[#111827]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                          Corrida (km)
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
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-[#111827]"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Objetivo Principal (Pace / Tempo / Potência) & Marca Atual */}
                <div className="bg-orange-50/50 p-4 rounded-xl border border-orange-200 space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="text-[11px] font-['IBM_Plex_Mono'] font-bold text-[#EA580C] uppercase tracking-wider">
                      OBJETIVO PRINCIPAL & NÍVEL ATUAL (USADO PELA IA PARA CALCULAR RITMOS)
                    </span>
                    <span className="text-[10px] font-['IBM_Plex_Mono'] text-slate-500">
                      {schema.id === 'MULTISPORT'
                        ? 'Ex: Fechar 70.3 em 5h 15m • Último Olímpico em 2h 30m'
                        : 'Ex: Meta 20:00 nos 5km • Já corro em 22:00'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-['IBM_Plex_Mono']">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                        Tipo de Objetivo Principal
                      </label>
                      <select
                        value={goalMetricType}
                        onChange={(e) => setGoalMetricType(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-[#111827]"
                      >
                        <option value="TIME">Tempo Alvo (ex: 20:00 ou 5h15)</option>
                        <option value="PACE">Pace Alvo (ex: 04:00 /km)</option>
                        <option value="POWER_SPEED">Potência / Vel. (ex: 260 W)</option>
                        <option value="FINISH">Completar / Performance</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                        {goalMetricType === 'PACE'
                          ? 'Pace Alvo na Prova'
                          : goalMetricType === 'POWER_SPEED'
                            ? 'Potência / Velocidade Alvo'
                            : goalMetricType === 'FINISH'
                              ? 'Meta Adicional (Opcional)'
                              : 'Tempo Alvo na Prova *'}
                      </label>
                      <input
                        type="text"
                        value={goalTargetValue}
                        onChange={(e) => setGoalTargetValue(e.target.value)}
                        placeholder={
                          goalMetricType === 'PACE'
                            ? 'Ex: 04:00 /km'
                            : goalMetricType === 'POWER_SPEED'
                              ? 'Ex: 260 W ou 34 km/h'
                              : goalMetricType === 'FINISH'
                                ? 'Ex: Completar bem sem quebrar'
                                : schema.id === 'MULTISPORT'
                                  ? 'Ex: 5h 15m (ou 2h 20m)'
                                  : 'Ex: 20:00 (ou 1:45:00)'
                        }
                        className="w-full px-3 py-2 bg-white border border-orange-300 rounded-lg text-xs font-bold text-[#EA580C] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                        Sua Marca / Ritmo Atual Hoje
                      </label>
                      <input
                        type="text"
                        value={currentBaselineValue}
                        onChange={(e) => setCurrentBaselineValue(e.target.value)}
                        placeholder={
                          goalMetricType === 'PACE'
                            ? 'Ex: 04:24 /km'
                            : goalMetricType === 'POWER_SPEED'
                              ? 'Ex: 225 W ou 30 km/h'
                              : schema.id === 'MULTISPORT'
                                ? 'Ex: 5h 40m ou Olímpico 2h35'
                                : 'Ex: 22:00 (ou 04:24 /km)'
                        }
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-600 uppercase mb-1">
                      Instruções Extras para o Treinador IA (Opcional)
                    </label>
                    <input
                      type="text"
                      value={coachPromptNotes}
                      onChange={(e) => setCoachPromptNotes(e.target.value)}
                      placeholder="Ex: Foco na transição bike-corrida aos sábados; natação em piscina de 25m."
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                    />
                  </div>
                </div>

                {/* Frequência Semanal + Prioridade */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-2 border-t border-slate-100">
                  <div className="md:col-span-8">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                      Disponibilidade máxima semanal (dias livres para treinar) *
                    </label>
                    <p className="text-[11px] text-slate-500 mb-2">
                      A IA dosará quantos dias treinar e onde encaixar descanso conforme seu nível, modalidade e anamnese.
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
                              : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-300'
                          }`}
                        >
                          Até {freq}x / sem
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="md:col-span-4">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-2">
                      Prioridade do Evento
                    </label>
                    <select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold font-['IBM_Plex_Mono'] text-[#111827]"
                    >
                      <option value="A">Prova A (Objetivo Principal)</option>
                      <option value="B">Prova B (Preparatória)</option>
                      <option value="C">Prova C (Treino / Controle)</option>
                    </select>
                  </div>
                </div>

                {/* Periodization Model & Post-Race Transition */}
                <div className="pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-12 gap-4">
                  <div className="md:col-span-7">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-2">
                      Modelo de Periodização (Macrociclo)
                    </label>
                    <select
                      value={periodizationModel}
                      onChange={(e) => setPeriodizationModel(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-[#111827]"
                    >
                      <option value="AUTO">Inteligente (Automático pela distância &amp; nível)</option>
                      <option value="LINEAR">Linear Clássica (Volume alto → Velocidade perto da prova)</option>
                      <option value="REVERSE_LINEAR">Linear Reversa (Qualidade cedo → Volume longo / Maratona)</option>
                      <option value="BLOCK">Em Blocos (Foco concentrado de 2–4 sem por capacidade)</option>
                      <option value="UNDULATING">Ondulatória (Alternância semanal p/ várias provas)</option>
                    </select>
                  </div>

                  <div className="md:col-span-5">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-2">
                      Transição Pós-Prova (Recuperação Ativa)
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { val: 0, label: 'Sem' },
                        { val: 1, label: '1 sem' },
                        { val: 2, label: '2 sem' }
                      ].map((opt) => (
                        <button
                          key={opt.val}
                          type="button"
                          onClick={() => setTransitionWeeks(opt.val)}
                          className={`py-2 px-2 rounded-xl text-xs font-bold font-['IBM_Plex_Mono'] border transition-all ${
                            transitionWeeks === opt.val
                              ? 'bg-[#111827] text-white border-[#111827] shadow-xs'
                              : 'bg-slate-50 text-slate-600 border-slate-300 hover:bg-slate-100'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Optional Gemini Key Config */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2 shadow-xs">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2 text-xs text-slate-700">
                    <Cpu className="w-4 h-4 text-[#F97316]" />
                    <span>
                      <strong>Motor IA:</strong> Usa <strong>Google Gemini</strong> (se configurado no servidor ou chave abaixo) com fallback automático para o <strong>Treinador Inteligente EFRA</strong> considerando sua Biometria e Anamnese.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowKeyInput(!showKeyInput)}
                    className="text-xs font-['IBM_Plex_Mono'] font-bold text-[#EA580C] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    {showKeyInput ? 'Ocultar chave Gemini' : 'Informar chave Gemini (opcional)'}
                  </button>
                </div>

                {showKeyInput && (
                  <input
                    type="password"
                    value={geminiApiKey}
                    onChange={(e) => setGeminiApiKey(e.target.value)}
                    placeholder="Cole sua Gemini API Key aqui (opcional — se vazio, usa chave do servidor ou motor local)"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-['IBM_Plex_Mono']"
                  />
                )}
              </div>

              {/* Existing Events List */}
              {existingEvents.length > 0 && (
                <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2.5 shadow-xs">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase tracking-wider">
                      EVENTOS CADASTRADOS ({existingEvents.length})
                    </div>
                    <span className="text-[10px] font-['IBM_Plex_Mono'] text-slate-400">
                      Clique em &quot;Redefinir Próximos&quot; para ajustar treinos futuros com base no histórico real
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {existingEvents.map((ev) => (
                      <div key={ev.id} className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-bold font-['Outfit'] text-[#111827] truncate">{ev.title}</div>
                          <div className="text-[10px] font-['IBM_Plex_Mono'] text-slate-500">
                            {formatDateBr(ev.targetDate)} • {ev.daysRemaining} dias • {ev.subtitle}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEventWorkouts(ev)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] font-['Outfit'] flex items-center gap-1 transition cursor-pointer"
                            title="Ver todos os treinos passados, executados e futuros deste evento"
                          >
                            <Calendar className="w-3 h-3" />
                            <span>Ver Treinos</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openReplanForEvent(ev, 'form')}
                            className="px-2.5 py-1.5 rounded-lg bg-orange-50 hover:bg-orange-100 text-[#C2410C] border border-orange-200 font-bold text-[11px] font-['Outfit'] flex items-center gap-1 transition cursor-pointer"
                            title="Recalcular apenas os próximos treinos não realizados considerando seu histórico real"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>Redefinir</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteEvent(ev)}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                            title="Excluir evento"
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
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs transition cursor-pointer text-center"
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  disabled={generating}
                  className="w-full sm:w-auto justify-center bg-[#F97316] hover:bg-[#EA580C] text-white font-extrabold font-['Outfit'] py-3 px-6 rounded-xl transition flex items-center gap-2 shadow-md hover:shadow-lg disabled:opacity-50 cursor-pointer"
                >
                  {generating ? (
                    <>
                      <span className="animate-spin">⟳</span>
                      <span>Treinador IA montando planilha...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Gerar Planejamento com Treinador IA</span>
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
                    ? `Há ${Math.abs(rawCountdown)}d`
                    : rawCountdown === 0
                      ? 'Hoje!'
                      : `Faltam ${rawCountdown}d`;

                return (
                  <>
                    {/* Event Overview Banner + Replan Button */}
                    <div className="bg-[#111827] text-white p-4 sm:p-5 rounded-2xl border border-slate-800 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-[#F97316] uppercase tracking-wider">
                              EVENTO ALVO • CICLO COMPLETO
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
                            Prova: {formatDateBr(ev.targetDate)} {ev.subtitle ? `• ${ev.subtitle}` : ''} • {execCount}/{totalCount} treinos concluídos ({pct}%)
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setStep('form')}
                            className="px-3 py-2 rounded-xl border border-slate-600 text-xs font-bold text-slate-200 hover:bg-slate-800 transition flex items-center gap-1.5 cursor-pointer"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            Voltar aos Eventos
                          </button>
                          <button
                            type="button"
                            onClick={() => openReplanForEvent(ev, 'event-workouts')}
                            className="px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white font-extrabold font-['Outfit'] text-xs flex items-center gap-1.5 shadow-md transition cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Redefinir Próximos Treinos</span>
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
                          <span>{(ev.executedDistanceKm || 0).toFixed(1)} / {(ev.totalPlannedDistanceKm || 0).toFixed(1)} km executados</span>
                          <span>{pct}% concluído</span>
                        </div>
                      </div>
                    </div>

                    {/* Macrocycle Timeline */}
                    {eventWorkoutsData?.macrocycleTimeline?.phases?.length > 0 && (
                      <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2 shadow-xs">
                        <div className="flex items-center justify-between text-[11px] font-['IBM_Plex_Mono']">
                          <span className="font-bold text-slate-700 uppercase tracking-wider">
                            Mesociclos do Evento ({eventWorkoutsData.macrocycleTimeline.totalWeeks} sem)
                          </span>
                          <span className="text-slate-500">{eventWorkoutsData.macrocycleTimeline.modelLabel}</span>
                        </div>
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                          {eventWorkoutsData.macrocycleTimeline.phases.map((ph) => {
                            const tone = ph.key === 'BASE'
                              ? 'bg-sky-50 border-sky-200 text-sky-900'
                              : ph.key === 'SPECIFIC'
                                ? 'bg-amber-50 border-amber-200 text-amber-900'
                                : ph.key === 'TAPER'
                                  ? 'bg-orange-50 border-orange-300 text-orange-950'
                                  : 'bg-emerald-50 border-emerald-200 text-emerald-900';
                            return (
                              <div
                                key={ph.key}
                                className={`rounded-lg border px-2.5 py-1.5 ${tone} ${ph.active ? 'ring-2 ring-[#F97316]/60' : 'opacity-85'}`}
                              >
                                <div className="flex items-center justify-between text-[10px] font-['IBM_Plex_Mono'] font-bold uppercase">
                                  <span>{ph.label}</span>
                                  <span>Sem {ph.startWeek}–{ph.endWeek}</span>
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
                        { id: 'ALL', label: 'Todos', count: summary.totalCount || 0, activeCls: 'bg-[#111827] text-white border-[#111827]', baseCls: 'bg-white text-[#111827] border-slate-200 hover:bg-slate-50' },
                        { id: 'COMPLETED', label: 'Realizados', count: summary.completedCount || 0, activeCls: 'bg-emerald-700 text-white border-emerald-700', baseCls: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100' },
                        { id: 'PARTIAL', label: 'Parciais', count: summary.partialCount || 0, activeCls: 'bg-amber-600 text-white border-amber-600', baseCls: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100' },
                        { id: 'MISSED', label: 'Não Feitos / Venc.', count: missedTotal, activeCls: 'bg-rose-600 text-white border-rose-600', baseCls: 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100' },
                        { id: 'FUTURE', label: 'Futuros Planej.', count: summary.futurePlannedCount || 0, activeCls: 'bg-cyan-700 text-white border-cyan-700', baseCls: 'bg-cyan-50 text-cyan-800 border-cyan-200 hover:bg-cyan-100 col-span-2 sm:col-span-1' }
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
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white p-3 rounded-xl border border-slate-200 shadow-xs">
                      <div className="flex flex-wrap items-center gap-1.5 font-['IBM_Plex_Mono'] text-[11px]">
                        {[
                          { id: 'ALL', label: `Todos (${summary.totalCount || 0})` },
                          { id: 'PAST', label: `Passados (${summary.pastCount || 0})` },
                          { id: 'FUTURE', label: `Hoje & Futuros (${summary.futureCount || 0})` }
                        ].map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setEventTimeFilter(tab.id)}
                            className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                              eventTimeFilter === tab.id
                                ? 'bg-[#111827] text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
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
                        placeholder="Buscar por título, modalidade ou data..."
                        className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-[#111827] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316] sm:w-64"
                      />
                    </div>

                    {/* Full Chronological Workouts List */}
                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
                      {loadingEventWorkouts ? (
                        <div className="p-8 text-center text-xs font-['IBM_Plex_Mono'] text-slate-500">
                          ⟳ Carregando todos os treinos do evento...
                        </div>
                      ) : filteredEventWorkouts.length === 0 ? (
                        <div className="p-8 text-center text-xs font-['IBM_Plex_Mono'] text-slate-500">
                          Nenhum treino encontrado para o filtro selecionado.
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
                          {filteredEventWorkouts.map((w) => {
                            const wSchema = getModalitySchema(w.modality);
                            const st = (w.status || 'PLANNED').toUpperCase();
                            const isPast = w.date && w.date < todayIso;
                            const isToday = w.date === todayIso;
                            const isOverdue = st === 'PLANNED' && isPast;

                            const statusBadge = st === 'COMPLETED'
                              ? { text: 'REALIZADO', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' }
                              : st === 'PARTIAL'
                                ? { text: 'PARCIAL', cls: 'bg-amber-100 text-amber-800 border-amber-200' }
                                : st === 'MISSED'
                                  ? { text: 'NÃO REALIZADO', cls: 'bg-rose-100 text-rose-800 border-rose-200' }
                                  : isOverdue
                                    ? { text: 'VENCIDO', cls: 'bg-rose-50 text-rose-700 border-rose-200' }
                                    : { text: 'PLANEJADO', cls: 'bg-slate-100 text-slate-700 border-slate-200' };

                            const distVal = w.actualDistanceKm ?? w.plannedDistanceKm;
                            const minsVal = w.actualDurationMinutes ?? w.plannedDurationMinutes;

                            return (
                              <div
                                key={w.id}
                                onClick={() => onSelectWorkout?.(w)}
                                className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition ${
                                  onSelectWorkout ? 'hover:bg-orange-50/50 cursor-pointer' : 'hover:bg-slate-50'
                                } ${isToday ? 'bg-orange-50/30 border-l-4 border-l-[#F97316]' : ''}`}
                              >
                                <div className="flex items-start gap-3 min-w-0">
                                  <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border border-slate-200 bg-slate-50">
                                    <GoogleIcon name={wSchema.icon} className="w-4 h-4 text-[#111827]" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="text-[11px] font-['IBM_Plex_Mono'] font-bold text-slate-500">
                                        {formatDateBr(w.date)}
                                      </span>
                                      {isToday && (
                                        <span className="text-[9px] font-['IBM_Plex_Mono'] font-extrabold px-1.5 py-0.5 rounded bg-[#F97316] text-white">
                                          HOJE
                                        </span>
                                      )}
                                      {!isToday && (
                                        <span className={`text-[9px] font-['IBM_Plex_Mono'] font-bold px-1.5 py-0.5 rounded ${
                                          isPast ? 'bg-slate-100 text-slate-500' : 'bg-cyan-50 text-cyan-700'
                                        }`}>
                                          {isPast ? 'PASSADO' : 'FUTURO'}
                                        </span>
                                      )}
                                      <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-600 uppercase">
                                        {wSchema.label}
                                      </span>
                                    </div>
                                    <div className="font-bold font-['Outfit'] text-sm text-[#111827] truncate">
                                      {w.title}
                                    </div>
                                    {(w.stage2Desc || w.systemDiagnosis) && (
                                      <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                                        {w.stage2Desc || w.systemDiagnosis}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 flex-wrap shrink-0 pl-12 sm:pl-0 font-['IBM_Plex_Mono'] text-[11px]">
                                  {distVal != null && (
                                    <span className="bg-cyan-50 text-cyan-800 font-bold px-2 py-0.5 rounded">
                                      {wSchema.id === 'SWIMMING' ? `${Math.round(distVal * 1000)}m` : `${Number(distVal).toFixed(1)} km`}
                                    </span>
                                  )}
                                  {minsVal != null && (
                                    <span className="bg-slate-100 text-slate-700 font-bold px-2 py-0.5 rounded">
                                      {minsVal}m
                                    </span>
                                  )}
                                  {w.plannedHeartRateZone && (
                                    <span className="bg-rose-50 text-rose-700 font-bold px-2 py-0.5 rounded">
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
                    EVENTO SELECIONADO PARA REPLANEJAMENTO
                  </div>
                  <h3 className="text-lg sm:text-xl font-extrabold font-['Outfit'] mt-0.5">{replanEvent.title}</h3>
                  <p className="text-xs text-slate-300 font-['IBM_Plex_Mono']">
                    Prova: {formatDateBr(replanEvent.targetDate)} • {replanEvent.daysRemaining} dias restantes • {replanEvent.subtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(replanOriginStep === 'event-workouts' && eventWorkoutsTarget ? 'event-workouts' : 'form')}
                  className="px-3 py-1.5 rounded-lg border border-slate-600 text-xs font-bold text-slate-200 hover:bg-slate-800 transition flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  {replanOriginStep === 'event-workouts' ? 'Voltar aos Treinos' : 'Voltar aos Eventos'}
                </button>
              </div>

              {/* Historical Execution X-Ray */}
              <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 space-y-3 shadow-xs">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    RAIO-X DO HISTÓRICO REALIZADO (O QUE A IA VAI CONSIDERAR)
                  </div>
                  {replanSummary?.adaptationLabel && (
                    <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold px-2.5 py-0.5 rounded-full bg-orange-50 text-[#C2410C] border border-orange-200">
                      Estratégia Sugerida: {replanSummary.adaptationLabel}
                    </span>
                  )}
                </div>

                {loadingReplanSummary ? (
                  <div className="p-4 text-center text-xs font-['IBM_Plex_Mono'] text-slate-500">
                    Analisando treinos realizados, parciais e atrasados deste evento...
                  </div>
                ) : replanSummary ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 font-['IBM_Plex_Mono']">
                      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 text-center">
                        <div className="text-[10px] font-bold text-emerald-700 uppercase">Realizados</div>
                        <div className="text-lg font-black text-emerald-800">{replanSummary.completedCount}</div>
                      </div>
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 text-center">
                        <div className="text-[10px] font-bold text-amber-700 uppercase">Parciais</div>
                        <div className="text-lg font-black text-amber-800">{replanSummary.partialCount}</div>
                      </div>
                      <div className="bg-rose-50 border border-rose-200 rounded-xl p-2.5 text-center">
                        <div className="text-[10px] font-bold text-rose-700 uppercase">Perdidos / Vencidos</div>
                        <div className="text-lg font-black text-rose-800">
                          {(replanSummary.explicitMissedCount || 0) + (replanSummary.overduePlannedCount || 0)}
                        </div>
                      </div>
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-center">
                        <div className="text-[10px] font-bold text-slate-500 uppercase">Aderência</div>
                        <div className="text-lg font-black text-[#111827]">{replanSummary.adherencePct}%</div>
                      </div>
                      <div className="bg-cyan-50 border border-cyan-200 rounded-xl p-2.5 text-center col-span-2 sm:col-span-1">
                        <div className="text-[10px] font-bold text-cyan-800 uppercase">Futuros a Redefinir</div>
                        <div className="text-lg font-black text-cyan-900">{replanSummary.futurePlannedCount}</div>
                      </div>
                    </div>

                    {replanSummary.detectedSignals?.length > 0 && (
                      <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3 text-xs text-amber-950 space-y-1">
                        <div className="font-bold font-['IBM_Plex_Mono'] text-[10px] uppercase text-amber-800">
                          Sinais detectados nos treinos anteriores:
                        </div>
                        <ul className="list-disc pl-5 space-y-0.5">
                          {replanSummary.detectedSignals.map((sig, idx) => (
                            <li key={idx}>{sig}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-3 leading-relaxed">
                      {replanSummary.adaptationDiagnosis}
                    </p>
                  </div>
                ) : null}
              </div>

              {/* Replan Parameters */}
              <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 space-y-4 shadow-xs">
                <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5 text-[#F97316]" />
                  CONFIGURAÇÃO DA REDEFINIÇÃO
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                      Redefinir treinos a partir de *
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
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-[#111827] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                      required
                    />
                    <p className="text-[10px] text-slate-500 font-['IBM_Plex_Mono'] mt-1">
                      Treinos já realizados, parciais ou anteriores a esta data serão 100% preservados.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                      Frequência semanal daqui pra frente
                    </label>
                    <div className="grid grid-cols-7 gap-1.5">
                      {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                        <button
                          type="button"
                          key={d}
                          onClick={() => setReplanFrequency(d)}
                          className={`py-2 rounded-lg text-xs font-['IBM_Plex_Mono'] font-bold border transition cursor-pointer ${
                            replanFrequency === d
                              ? 'bg-[#111827] text-[#F97316] border-slate-800 ring-2 ring-[#F97316]'
                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {d}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                    Motivo / Como você está se sentindo? (para a IA adaptar carga e ritmo)
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {[
                      'Fiquei doente / gripado nos últimos dias',
                      'Viajei e perdi treinos da semana',
                      'Senti fadiga muscular / não rendi bem',
                      'Leve desconforto / dor articular',
                      'Estou ótimo e descansado — manter progressão'
                    ].map((quick) => (
                      <button
                        type="button"
                        key={quick}
                        onClick={() => setReplanNotes(quick)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
                          replanNotes === quick
                            ? 'bg-[#F97316] text-white border-[#EA580C]'
                            : 'bg-slate-50 hover:bg-orange-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {quick}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    value={replanNotes}
                    onChange={(e) => setReplanNotes(e.target.value)}
                    placeholder="Ex: Fiquei 1 semana sem correr por gripe e quero retomar com segurança..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700 font-medium cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={markOverdueAsMissed}
                    onChange={(e) => setMarkOverdueAsMissed(e.target.checked)}
                    className="rounded border-slate-300 text-[#F97316] focus:ring-[#F97316]"
                  />
                  <span>Marcar treinos anteriores não realizados (em aberto antes da data de corte) como &quot;Não Realizados&quot;</span>
                </label>
              </div>

              <div className="pt-1 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep('form')}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs transition cursor-pointer"
                >
                  Voltar
                </button>

                <button
                  type="submit"
                  disabled={generating}
                  className="w-full sm:w-auto justify-center bg-[#F97316] hover:bg-[#EA580C] text-white font-extrabold font-['Outfit'] py-3 px-6 rounded-xl transition flex items-center gap-2 shadow-md hover:shadow-lg disabled:opacity-50 cursor-pointer"
                >
                  {generating ? (
                    <>
                      <span className="animate-spin">⟳</span>
                      <span>Recalculando com base no histórico...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Analisar Histórico &amp; Recalcular Próximos Treinos</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            /* STEP 2: RESUMO DO QUE FOI PLANEJADO -> SALVAR OU CANCELAR */
            <div className="space-y-5">
              {/* Summary Hero Card */}
              <div className="bg-white p-5 rounded-2xl border-2 border-[#F97316] space-y-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-[#EA580C] uppercase tracking-wider">
                      {previewPlan?.isReplan ? 'REPLANEJAMENTO ADAPTATIVO' : 'RESUMO DO TREINADOR INTELIGENTE'} • {previewPlan?.aiProviderUsed}
                    </span>
                    <h3 className="text-xl font-extrabold font-['Outfit'] text-[#111827] mt-0.5">
                      {previewPlan?.eventName} • {formatDateBr(previewPlan?.targetDate)}
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {previewPlan?.periodizationModelLabel && (
                      <span className="bg-orange-100 text-[#C2410C] border border-orange-200 text-[11px] font-['IBM_Plex_Mono'] font-bold px-2.5 py-1 rounded-lg">
                        {previewPlan.periodizationModelLabel}
                      </span>
                    )}
                    <span className="bg-[#111827] text-white text-[11px] font-['IBM_Plex_Mono'] font-bold px-3 py-1 rounded-lg">
                      {previewPlan?.currentPhase}
                    </span>
                  </div>
                </div>

                {previewPlan?.macrocycleTimeline?.phases?.length > 0 && (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-['IBM_Plex_Mono']">
                      <span className="font-bold text-slate-700 uppercase tracking-wider">
                        Ciclo &amp; Mesociclos ({previewPlan.macrocycleTimeline.totalWeeks} sem)
                      </span>
                      <span className="text-slate-500">
                        {previewPlan.macrocycleTimeline.modelLabel}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      {previewPlan.macrocycleTimeline.phases.map((ph) => {
                        const tone = ph.key === 'BASE'
                          ? 'bg-sky-50 border-sky-200 text-sky-900'
                          : ph.key === 'SPECIFIC'
                            ? 'bg-amber-50 border-amber-200 text-amber-900'
                            : ph.key === 'TAPER'
                              ? 'bg-orange-50 border-orange-300 text-orange-950'
                              : 'bg-emerald-50 border-emerald-200 text-emerald-900';
                        return (
                          <div
                            key={ph.key}
                            className={`rounded-lg border px-2.5 py-2 ${tone} ${ph.active ? 'ring-2 ring-[#F97316]/60' : ''}`}
                          >
                            <div className="flex items-center justify-between gap-1 text-[10px] font-['IBM_Plex_Mono'] font-bold uppercase">
                              <span>{ph.label}</span>
                              <span>Sem {ph.startWeek}–{ph.endWeek}</span>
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
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200 font-['IBM_Plex_Mono'] text-xs">
                    <div>
                      <div className="text-[10px] text-slate-500 uppercase">Estratégia Aplicada</div>
                      <div className="font-bold text-[#EA580C]">{previewPlan.adaptationLabel}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 uppercase">Histórico Preservado</div>
                      <div className="font-bold text-emerald-700">
                        {(previewPlan.completedCount || 0) + (previewPlan.partialCount || 0)} feitos/parciais
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 uppercase">Aderência Lida</div>
                      <div className="font-bold text-[#111827]">{previewPlan.adherencePct}%</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 uppercase">Carga Inicial</div>
                      <div className="font-bold text-cyan-800">{previewPlan.initialVolumePct}% da curva</div>
                    </div>
                  </div>
                )}

                <p className="text-sm text-slate-700 font-['Inter'] leading-relaxed bg-orange-50/60 border border-orange-200/80 p-3.5 rounded-xl">
                  {previewPlan?.planSummary}
                </p>

                {previewPlan?.goalAnalysisLabel && (
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 text-white px-4 py-2.5 rounded-xl text-xs font-['IBM_Plex_Mono']">
                    <span className="font-bold text-[#FB923C]">{previewPlan.goalAnalysisLabel}</span>
                    {previewPlan.targetPaceComputed && (
                      <span className="bg-[#F97316] text-white px-2.5 py-0.5 rounded font-extrabold">
                        Ritmo Alvo: {previewPlan.targetPaceComputed}
                      </span>
                    )}
                  </div>
                )}

                {previewPlan?.dosingRationale && (
                  <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5 text-xs text-emerald-950 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-['IBM_Plex_Mono'] font-bold">
                      <span className="text-emerald-800">
                        DOSAGEM DA IA: {previewPlan.recommendedSessionsPerWeek} treinos/sem • {previewPlan.restDaysPerWeek} dias de descanso/sem
                      </span>
                      <span className="text-slate-600">
                        Disponibilidade informada: até {previewPlan.weeklyFrequencyDays}x/sem
                      </span>
                    </div>
                    <p className="text-xs text-emerald-900/90 font-['Inter'] leading-relaxed">
                      {previewPlan.dosingRationale}
                    </p>
                  </div>
                )}

                {/* Clinical Alerts from Anamnesis */}
                {previewPlan?.clinicalAlerts?.length > 0 && (
                  <div className={`p-3.5 rounded-xl border text-xs space-y-1 ${
                    previewPlan.restrictedHighIntensity
                      ? 'bg-rose-50 border-rose-200 text-rose-900'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}>
                    <div className="font-bold flex items-center gap-1.5 font-['IBM_Plex_Mono']">
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      ADAPTAÇÕES DE SEGURANÇA BASEADAS NA SUA ANAMNESE:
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
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-center">
                    <div className="text-[10px] text-slate-500 font-bold uppercase">TREINOS GERADOS</div>
                    <div className="text-xl font-extrabold text-[#111827] mt-0.5">{previewPlan?.totalWorkouts}</div>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-center">
                    <div className="text-[10px] text-slate-500 font-bold uppercase flex items-center justify-center gap-1">
                      <Route className="w-3 h-3 text-cyan-600" /> DISTÂNCIA TOTAL
                    </div>
                    <div className="text-xl font-extrabold text-[#0EA5E9] mt-0.5">{previewPlan?.totalPlannedKm} km</div>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-center">
                    <div className="text-[10px] text-slate-500 font-bold uppercase flex items-center justify-center gap-1">
                      <Clock className="w-3 h-3 text-[#F97316]" /> TEMPO TOTAL
                    </div>
                    <div className="text-xl font-extrabold text-[#111827] mt-0.5">
                      {formatMinutesToHours(previewPlan?.totalPlannedMinutes)}
                    </div>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-center">
                    <div className="text-[10px] text-slate-500 font-bold uppercase flex items-center justify-center gap-1">
                      <Zap className="w-3 h-3 text-emerald-600" /> CARGA TOTAL (TSS)
                    </div>
                    <div className="text-xl font-extrabold text-emerald-700 mt-0.5">{previewPlan?.totalPlannedTss} pts</div>
                  </div>
                </div>
              </div>

              {/* Weekly Breakdown List of Planned Sessions */}
              <div className="space-y-3">
                <div className="text-xs font-['IBM_Plex_Mono'] font-bold text-slate-600 uppercase">
                  CRONOGRAMA PREVISTO ({previewPlan?.totalWorkouts} SESSÕES PRONTAS PARA INSERIR NA PLANILHA)
                </div>

                {groupedWorkouts.map((grp) => (
                  <div key={grp.weekStart} className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
                    <div className="bg-[#111827] text-white px-4 py-2 flex items-center justify-between text-xs font-['IBM_Plex_Mono']">
                      <span className="font-bold">{grp.label}</span>
                      <span className="text-[#FB923C] font-bold">{grp.items.length} sessões</span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {grp.items.map((w, i) => {
                        const wSchema = getModalitySchema(w.modality);
                        return (
                          <div key={i} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/80">
                            <div className="flex items-start gap-3">
                              <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                                <GoogleIcon name={wSchema.modality.icon} className={`w-5 h-5 ${wSchema.categoryMeta.accentText}`} />
                              </div>
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-xs font-['IBM_Plex_Mono'] font-bold text-[#EA580C]">
                                    {formatDateBr(w.date)} ({w.dayOfWeek})
                                  </span>
                                  <span className="text-sm font-bold font-['Outfit'] text-[#111827]">
                                    {w.title}
                                  </span>
                                  <span className="text-[10px] font-['IBM_Plex_Mono'] bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                                    {w.modality}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-600 mt-0.5">
                                  {w.stage2Desc || w.systemDiagnosis}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-3 text-xs font-['IBM_Plex_Mono'] font-bold text-slate-700 shrink-0 pl-12 sm:pl-0">
                              {w.plannedDistanceKm != null && (
                                <span className="bg-cyan-50 text-cyan-800 px-2 py-0.5 rounded">
                                  {wSchema.id === 'SWIMMING' ? `${Math.round(w.plannedDistanceKm * 1000)}m` : `${w.plannedDistanceKm}km`}
                                </span>
                              )}
                              {w.plannedDurationMinutes != null && (
                                <span className="bg-slate-100 px-2 py-0.5 rounded">{w.plannedDurationMinutes}m</span>
                              )}
                              {w.plannedHeartRateZone && (
                                <span className="bg-rose-50 text-rose-700 px-2 py-0.5 rounded">{w.plannedHeartRateZone}</span>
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
              <div className="sticky bottom-0 bg-white border-t border-slate-200 p-3.5 sm:p-4 -mx-4 sm:-mx-6 -mb-4 sm:-mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 shadow-lg">
                <button
                  type="button"
                  onClick={handleCancelPreview}
                  disabled={saving}
                  className="w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  {previewPlan?.isReplan ? 'Voltar / Ajustar Replanejamento' : 'Voltar / Editar Evento'}
                </button>

                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={saving}
                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 font-extrabold text-xs transition cursor-pointer text-center"
                  >
                    CANCELAR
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
                        <span>{previewPlan?.isReplan ? 'Atualizando próximos treinos...' : 'Salvando na planilha...'}</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>
                          {previewPlan?.isReplan
                            ? `ATUALIZAR PRÓXIMOS TREINOS (${previewPlan?.totalWorkouts} sessões)`
                            : `SALVAR NA PLANILHA (${previewPlan?.totalWorkouts} treinos)`}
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
    </div>
  );
}
