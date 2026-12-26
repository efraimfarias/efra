import React from 'react';
import GoogleIcon from '../GoogleIcon';
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  Layers,
  Repeat,
  Clock
} from '../GoogleIcon';
import {
  MODALITY_CATALOG,
  getModalitySchema,
  getModalityLabel,
  createDefaultTriathlonSegments,
  computeMultisportSummary
} from '../../schemas/modalitySchema';
import { useI18n } from '../../i18n/I18nContext';

const SEGMENT_SPORT_OPTIONS = MODALITY_CATALOG.filter(m => m.schemaGroup !== 'MULTISPORT');

export default function MultisportBuilder({
  segments = [],
  onChange,
  showActual = false
}) {
  const { L, lang } = useI18n();
  const summary = computeMultisportSummary(segments);

  const handleAddSportSegment = () => {
    const nextIdx = segments.filter(s => s.segmentType !== 'TRANSITION').length + 1;
    const newSeg = {
      id: `seg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      segmentType: 'SPORT',
      label: L(`Etapa ${nextIdx}`, `Leg ${nextIdx}`, `Etapa ${nextIdx}`),
      modality: 'Run',
      plannedDistance: '5',
      actualDistance: '',
      plannedDurationMinutes: '25',
      actualDurationMinutes: '',
      plannedPace: '04:30 /km',
      actualPace: '',
      plannedHeartRateZone: 'ZONA 3',
      plannedCadence: '',
      plannedPowerWatts: '',
      plannedAvgSpeedKmh: '',
      plannedElevationGainM: '',
      poolLengthMeters: '25',
      swimStroke: 'Crawl / Livre',
      notes: ''
    };
    onChange([...segments, newSeg]);
  };

  const handleAddTransition = () => {
    const tCount = segments.filter(s => s.segmentType === 'TRANSITION').length + 1;
    const newT = {
      id: `trans-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      segmentType: 'TRANSITION',
      label: L(`Transição T${tCount}`, `Transition T${tCount}`, `Transición T${tCount}`),
      modality: 'Transition',
      plannedDurationMinutes: '3',
      actualDurationMinutes: '',
      notes: ''
    };
    onChange([...segments, newT]);
  };

  const handleLoadTriathlonPreset = () => {
    onChange(createDefaultTriathlonSegments());
  };

  const handleUpdate = (idx, field, value) => {
    const next = segments.map((seg, i) => (i === idx ? { ...seg, [field]: value } : seg));
    onChange(next);
  };

  const handleRemove = (idx) => {
    onChange(segments.filter((_, i) => i !== idx));
  };

  const handleMove = (idx, direction) => {
    const target = idx + direction;
    if (target < 0 || target >= segments.length) return;
    const next = [...segments];
    const temp = next[idx];
    next[idx] = next[target];
    next[target] = temp;
    onChange(next);
  };

  return (
    <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-orange-300 dark:border-orange-500/40 space-y-4 shadow-xs">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
        <div>
          <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-[#C2410C] dark:text-orange-400 uppercase tracking-wider flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-[#F97316]" />
            {L('CONTAINER MULTIESPORTE • SUB-ETAPAS ENCADEADAS', 'MULTISPORT CONTAINER • CHAINED LEGS', 'CONTENEDOR MULTIDEPORTE • ETAPAS ENCADENADAS')}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {L('Cada etapa renderiza automaticamente os campos específicos da sua modalidade.', 'Each leg automatically renders the fields specific to its sport.', 'Cada etapa muestra automáticamente los campos específicos de su deporte.')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLoadTriathlonPreset}
            className="px-2.5 py-1.5 bg-[#F97316] hover:bg-[#EA580C] text-white rounded-lg text-[11px] font-['IBM_Plex_Mono'] font-bold flex items-center gap-1 transition cursor-pointer"
          >
            <Repeat className="w-3.5 h-3.5" />
            {L('Preset Triathlon (Swim → T1 → Bike → T2 → Run)', 'Triathlon Preset (Swim → T1 → Bike → T2 → Run)', 'Preajuste Triatlón (Natación → T1 → Bici → T2 → Carrera)')}
          </button>
          <button
            type="button"
            onClick={handleAddSportSegment}
            className="px-2.5 py-1.5 bg-[#F97316] hover:bg-[#EA580C] text-white rounded-lg text-[11px] font-['IBM_Plex_Mono'] font-bold flex items-center gap-1 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {L('+ Etapa', '+ Leg', '+ Etapa')}
          </button>
          <button
            type="button"
            onClick={handleAddTransition}
            className="px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg text-[11px] font-['IBM_Plex_Mono'] font-bold flex items-center gap-1 transition cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5" />
            {L('+ Transição (T1/T2)', '+ Transition (T1/T2)', '+ Transición (T1/T2)')}
          </button>
        </div>
      </div>

      {/* Live Chain Pipeline Preview */}
      {segments.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-50 dark:bg-[#1E293B] p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-['IBM_Plex_Mono']">
          {segments.map((seg, idx) => {
            const isTrans = seg.segmentType === 'TRANSITION';
            const schema = !isTrans ? getModalitySchema(seg.modality) : null;
            return (
              <React.Fragment key={seg.id || idx}>
                <span className={`px-2 py-0.5 rounded font-bold border inline-flex items-center gap-1 ${
                  isTrans
                    ? 'bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                    : `${schema.categoryMeta.accentBg} ${schema.categoryMeta.accentText} ${schema.categoryMeta.accentBorder}`
                }`}>
                  {isTrans ? seg.label : <><GoogleIcon name={schema.modality.icon} className="w-3.5 h-3.5" /> {seg.label || getModalityLabel(schema.modality, lang)}</>}
                </span>
                {idx < segments.length - 1 && <ArrowRight className="w-3.5 h-3.5 text-slate-400" />}
              </React.Fragment>
            );
          })}

          <div className="ml-auto flex items-center gap-3 text-slate-700 dark:text-slate-200 font-bold">
            <span>{L('Total Plan', 'Total Plan', 'Total Plan')}: {summary.totalPlannedKm} km • {summary.totalPlannedMins} min</span>
          </div>
        </div>
      )}

      {/* Sequential Segment Blocks */}
      <div className="space-y-3">
        {segments.map((seg, idx) => {
          const isTransition = seg.segmentType === 'TRANSITION';
          const segSchema = !isTransition ? getModalitySchema(seg.modality) : null;
          const group = segSchema?.id;

          return (
            <div
              key={seg.id || idx}
              className={`p-3.5 rounded-xl border transition ${
                isTransition
                  ? 'bg-slate-50 dark:bg-[#1E293B] border-slate-300 dark:border-slate-700 border-dashed'
                  : `bg-white dark:bg-[#0B1120] border-slate-200 dark:border-slate-800 ${segSchema.categoryMeta.borderTop} shadow-2xs`
              }`}
            >
              {/* Segment Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 flex-1 min-w-0 w-full sm:w-auto sm:min-w-[220px]">
                  <span className="text-[10px] font-['IBM_Plex_Mono'] font-extrabold px-2 py-0.5 rounded bg-slate-900 dark:bg-slate-800 text-[#F97316]">
                    #{idx + 1}
                  </span>
                  <input
                    type="text"
                    value={seg.label || ''}
                    onChange={(e) => handleUpdate(idx, 'label', e.target.value)}
                    placeholder={isTransition ? L('Transição T1', 'Transition T1', 'Transición T1') : L('Nome da Etapa', 'Leg Name', 'Nombre de la Etapa')}
                    className="flex-1 text-xs font-bold font-['Outfit'] text-[#111827] dark:text-white bg-slate-50 dark:bg-[#1E293B] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-[#F97316]"
                  />
                </div>

                {!isTransition && (
                  <select
                    value={seg.modality}
                    onChange={(e) => handleUpdate(idx, 'modality', e.target.value)}
                    className="text-xs font-bold font-['IBM_Plex_Mono'] bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-[#111827] dark:text-white"
                  >
                    {SEGMENT_SPORT_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {getModalityLabel(opt, lang)} ({opt.code})
                      </option>
                    ))}
                  </select>
                )}

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleMove(idx, -1)}
                    disabled={idx === 0}
                    className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                    title={L('Mover para cima', 'Move up', 'Subir')}
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(idx, 1)}
                    disabled={idx === segments.length - 1}
                    className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                    title={L('Mover para baixo', 'Move down', 'Bajar')}
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(idx)}
                    className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded cursor-pointer"
                    title={L('Remover etapa', 'Remove leg', 'Eliminar etapa')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Dynamic Fields Inside Segment Based on Segment Modality Schema */}
              {isTransition ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-['IBM_Plex_Mono']">
                  <div>
                    <label className="block text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-0.5">{L('Duração Plan (min)', 'Plan Duration (min)', 'Duración Plan (min)')}</label>
                    <input
                      type="number"
                      value={seg.plannedDurationMinutes || ''}
                      onChange={(e) => handleUpdate(idx, 'plannedDurationMinutes', e.target.value)}
                      placeholder="3"
                      className="w-full px-2 py-1 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded text-xs font-bold dark:text-white"
                    />
                  </div>
                  {showActual && (
                    <div>
                      <label className="block text-[9px] font-bold text-emerald-700 dark:text-emerald-400 uppercase mb-0.5">{L('Duração Real (min)', 'Actual Duration (min)', 'Duración Real (min)')}</label>
                      <input
                        type="number"
                        value={seg.actualDurationMinutes || ''}
                        onChange={(e) => handleUpdate(idx, 'actualDurationMinutes', e.target.value)}
                        placeholder="2"
                        className="w-full px-2 py-1 bg-white dark:bg-[#0B1120] border border-emerald-300 dark:border-emerald-700 rounded text-xs font-bold text-emerald-700 dark:text-emerald-300"
                      />
                    </div>
                  )}
                  <div className={showActual ? '' : 'sm:col-span-2'}>
                    <label className="block text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-0.5">{L('Checklist / Notas de Transição', 'Transition Checklist / Notes', 'Lista / Notas de Transición')}</label>
                    <input
                      type="text"
                      value={seg.notes || ''}
                      onChange={(e) => handleUpdate(idx, 'notes', e.target.value)}
                      placeholder={L('Ex: Troca rápida capacete/tênis', 'e.g. Quick helmet/shoe change', 'Ej: Cambio rápido casco/zapatillas')}
                      className="w-full px-2 py-1 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded text-xs dark:text-white"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 font-['IBM_Plex_Mono']">
                  {group !== 'GYM_STRENGTH' && (
                    <div>
                      <label className="block text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-0.5">
                        {L('Dist. Plan', 'Plan Dist.', 'Dist. Plan')} ({segSchema.distanceUnit})
                      </label>
                      <input
                        type="number"
                        step={segSchema.distanceUnit === 'm' ? '50' : '0.1'}
                        value={seg.plannedDistance || ''}
                        onChange={(e) => handleUpdate(idx, 'plannedDistance', e.target.value)}
                        className="w-full px-2 py-1 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded text-xs font-bold dark:text-white"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-0.5">{L('Duração Plan (min)', 'Plan Duration (min)', 'Duración Plan (min)')}</label>
                    <input
                      type="number"
                      value={seg.plannedDurationMinutes || ''}
                      onChange={(e) => handleUpdate(idx, 'plannedDurationMinutes', e.target.value)}
                      className="w-full px-2 py-1 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded text-xs font-bold dark:text-white"
                    />
                  </div>

                  {group === 'RUN_WALK' && (
                    <>
                      <div>
                        <label className="block text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-0.5">{L('Pace Alvo', 'Target Pace', 'Ritmo Objetivo')}</label>
                        <input
                          type="text"
                          value={seg.plannedPace || ''}
                          onChange={(e) => handleUpdate(idx, 'plannedPace', e.target.value)}
                          placeholder="04:20 /km"
                          className="w-full px-2 py-1 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded text-xs font-bold text-[#06B6D4]"
                        />
                      </div>
                      <div>
                        <label className="block text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-0.5">{L('Cadência (spm)', 'Cadence (spm)', 'Cadencia (spm)')}</label>
                        <input
                          type="number"
                          value={seg.plannedCadence || ''}
                          onChange={(e) => handleUpdate(idx, 'plannedCadence', e.target.value)}
                          placeholder="182"
                          className="w-full px-2 py-1 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded text-xs font-bold dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-0.5">{L('Elevação (m)', 'Elevation (m)', 'Elevación (m)')}</label>
                        <input
                          type="number"
                          value={seg.plannedElevationGainM || ''}
                          onChange={(e) => handleUpdate(idx, 'plannedElevationGainM', e.target.value)}
                          placeholder="100"
                          className="w-full px-2 py-1 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded text-xs font-bold dark:text-white"
                        />
                      </div>
                    </>
                  )}

                  {group === 'CYCLING' && (
                    <>
                      <div>
                        <label className="block text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-0.5">{L('Vel. Média (km/h)', 'Avg Speed (km/h)', 'Vel. Media (km/h)')}</label>
                        <input
                          type="number"
                          step="0.1"
                          value={seg.plannedAvgSpeedKmh || ''}
                          onChange={(e) => handleUpdate(idx, 'plannedAvgSpeedKmh', e.target.value)}
                          placeholder="34.5"
                          className="w-full px-2 py-1 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded text-xs font-bold text-[#06B6D4]"
                        />
                      </div>
                      <div>
                        <label className="block text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-0.5">{L('Potência (W)', 'Power (W)', 'Potencia (W)')}</label>
                        <input
                          type="number"
                          value={seg.plannedPowerWatts || ''}
                          onChange={(e) => handleUpdate(idx, 'plannedPowerWatts', e.target.value)}
                          placeholder="225"
                          className="w-full px-2 py-1 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded text-xs font-bold text-[#C2410C] dark:text-orange-400"
                        />
                      </div>
                      <div>
                        <label className="block text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-0.5">{L('Cadência (rpm)', 'Cadence (rpm)', 'Cadencia (rpm)')}</label>
                        <input
                          type="number"
                          value={seg.plannedCadence || ''}
                          onChange={(e) => handleUpdate(idx, 'plannedCadence', e.target.value)}
                          placeholder="90"
                          className="w-full px-2 py-1 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded text-xs font-bold dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-0.5">{L('Altimetria (m)', 'Elevation (m)', 'Altimetría (m)')}</label>
                        <input
                          type="number"
                          value={seg.plannedElevationGainM || ''}
                          onChange={(e) => handleUpdate(idx, 'plannedElevationGainM', e.target.value)}
                          placeholder="620"
                          className="w-full px-2 py-1 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded text-xs font-bold dark:text-white"
                        />
                      </div>
                    </>
                  )}

                  {group === 'SWIMMING' && (
                    <>
                      <div>
                        <label className="block text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-0.5">{L('Pace / 100m', 'Pace / 100m', 'Ritmo / 100m')}</label>
                        <input
                          type="text"
                          value={seg.plannedPace || ''}
                          onChange={(e) => handleUpdate(idx, 'plannedPace', e.target.value)}
                          placeholder="01:42 /100m"
                          className="w-full px-2 py-1 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded text-xs font-bold text-[#06B6D4]"
                        />
                      </div>
                      {segSchema.showPoolLength && (
                        <div>
                          <label className="block text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-0.5">{L('Piscina', 'Pool', 'Piscina')}</label>
                          <select
                            value={seg.poolLengthMeters || '25'}
                            onChange={(e) => handleUpdate(idx, 'poolLengthMeters', e.target.value)}
                            className="w-full px-2 py-1 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded text-xs font-bold dark:text-white"
                          >
                            <option value="25">25m</option>
                            <option value="50">50m</option>
                          </select>
                        </div>
                      )}
                      <div>
                        <label className="block text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-0.5">{L('Estilo', 'Stroke', 'Estilo')}</label>
                        <input
                          type="text"
                          value={seg.swimStroke || ''}
                          onChange={(e) => handleUpdate(idx, 'swimStroke', e.target.value)}
                          placeholder={L('Crawl / Livre', 'Freestyle', 'Crol / Libre')}
                          className="w-full px-2 py-1 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded text-xs font-bold dark:text-white"
                        />
                      </div>
                    </>
                  )}

                  {showActual && group !== 'GYM_STRENGTH' && (
                    <div>
                      <label className="block text-[9px] font-bold text-emerald-700 dark:text-emerald-400 uppercase mb-0.5">
                        {L('Dist. Real', 'Actual Dist.', 'Dist. Real')} ({segSchema.distanceUnit})
                      </label>
                      <input
                        type="number"
                        step={segSchema.distanceUnit === 'm' ? '50' : '0.1'}
                        value={seg.actualDistance || ''}
                        onChange={(e) => handleUpdate(idx, 'actualDistance', e.target.value)}
                        className="w-full px-2 py-1 bg-emerald-50/40 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-700 rounded text-xs font-bold text-emerald-800 dark:text-emerald-300"
                      />
                    </div>
                  )}

                  {showActual && (
                    <div>
                      <label className="block text-[9px] font-bold text-emerald-700 dark:text-emerald-400 uppercase mb-0.5">{L('Tempo Real (min)', 'Actual Time (min)', 'Tiempo Real (min)')}</label>
                      <input
                        type="number"
                        value={seg.actualDurationMinutes || ''}
                        onChange={(e) => handleUpdate(idx, 'actualDurationMinutes', e.target.value)}
                        className="w-full px-2 py-1 bg-emerald-50/40 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-700 rounded text-xs font-bold text-emerald-800 dark:text-emerald-300"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
