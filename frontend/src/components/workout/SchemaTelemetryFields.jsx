import React, { useRef, useEffect } from 'react';
import { Plus, Trash2, Dumbbell, MapPinOff, Mountain, Waves, Gauge, Zap } from '../GoogleIcon';
import { createDefaultStrengthBlock } from '../../schemas/modalitySchema';
import { useI18n } from '../../i18n/I18nContext';

const parsePositiveFloat = (raw) => {
  if (raw === '' || raw == null) return null;
  const n = parseFloat(String(raw).replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
};

const parseStrictPaceMinutes = (raw) => {
  if (!raw || typeof raw !== 'string') return null;
  const m = raw.trim().match(/^(\d{1,2}):([0-5]\d)(?:\s*\/(?:km|100m))?$/i);
  if (!m) return null;
  const mins = parseInt(m[1], 10);
  const secs = parseInt(m[2], 10);
  const totalMin = mins + secs / 60;
  return totalMin > 0 ? totalMin : null;
};

const formatMinutesToPaceLabel = (totalMin, suffix = '/km') => {
  if (!Number.isFinite(totalMin) || totalMin <= 0) return '';
  const totalSec = Math.round(totalMin * 60);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} ${suffix}`;
};

const computeSyncedPatch = (prev, field, val, group, anchor) => {
  const patch = { [field]: val };
  const merged = { ...prev, ...patch };

  if (group !== 'RUN_WALK' && group !== 'SWIMMING' && group !== 'CYCLING') {
    return { patch, nextAnchor: anchor };
  }

  const distKm = parsePositiveFloat(merged.distanceKm);
  const durMin = parsePositiveFloat(merged.durationMinutes);

  if (group === 'CYCLING') {
    const spd = parsePositiveFloat(merged.avgSpeedKmh);
    if (field === 'durationMinutes') {
      if (distKm && durMin) patch.avgSpeedKmh = (distKm / (durMin / 60)).toFixed(1);
      return { patch, nextAnchor: 'duration' };
    }
    if (field === 'avgSpeedKmh') {
      if (distKm && spd) patch.durationMinutes = String(Math.max(1, Math.round((distKm / spd) * 60)));
      return { patch, nextAnchor: 'pace' };
    }
    if (field === 'distanceKm') {
      if (anchor === 'pace' && distKm && spd) {
        patch.durationMinutes = String(Math.max(1, Math.round((distKm / spd) * 60)));
      } else if (distKm && durMin) {
        patch.avgSpeedKmh = (distKm / (durMin / 60)).toFixed(1);
      } else if (distKm && spd) {
        patch.durationMinutes = String(Math.max(1, Math.round((distKm / spd) * 60)));
      }
      return { patch, nextAnchor: anchor };
    }
    return { patch, nextAnchor: anchor };
  }

  const suffix = group === 'SWIMMING' ? '/100m' : '/km';
  const units = distKm ? (group === 'SWIMMING' ? distKm * 10 : distKm) : null;
  const paceMin = parseStrictPaceMinutes(merged.pace);

  if (field === 'durationMinutes') {
    if (units && durMin) {
      patch.pace = formatMinutesToPaceLabel(durMin / units, suffix);
    }
    return { patch, nextAnchor: 'duration' };
  }
  if (field === 'pace') {
    if (units && paceMin) {
      patch.durationMinutes = String(Math.max(1, Math.round(units * paceMin)));
    }
    return { patch, nextAnchor: 'pace' };
  }
  if (field === 'distanceKm') {
    if (anchor === 'pace' && units && paceMin) {
      patch.durationMinutes = String(Math.max(1, Math.round(units * paceMin)));
    } else if (units && durMin) {
      patch.pace = formatMinutesToPaceLabel(durMin / units, suffix);
    } else if (units && paceMin) {
      patch.durationMinutes = String(Math.max(1, Math.round(units * paceMin)));
    }
    return { patch, nextAnchor: anchor };
  }

  return { patch, nextAnchor: anchor };
};

/**
 * Schema-driven telemetry inputs for Planned or Actual workout panels.
 * Adapts dynamically to RUN_WALK, CYCLING, GYM_STRENGTH, SWIMMING, and MULTISPORT.
 */
export function SchemaTelemetryFields({
  mode = 'planned', // 'planned' | 'actual'
  schema,
  values,
  onChange
}) {
  const { L } = useI18n();
  const isPlanned = mode === 'planned';
  const group = schema.id;
  const anchorRef = useRef((values?.pace || values?.avgSpeedKmh) ? 'pace' : 'duration');

  useEffect(() => {
    const hasRate = Boolean(parseStrictPaceMinutes(values?.pace) || parsePositiveFloat(values?.avgSpeedKmh));
    const hasDur = Boolean(parsePositiveFloat(values?.durationMinutes));
    if (!hasRate && hasDur) {
      anchorRef.current = 'duration';
    } else if (hasRate && !hasDur) {
      anchorRef.current = 'pace';
    }
  }, [group, values?.pace, values?.avgSpeedKmh, values?.durationMinutes]);

  const setField = (key, val) => {
    if (key === 'distanceKm' || key === 'durationMinutes' || key === 'pace' || key === 'avgSpeedKmh') {
      const { patch, nextAnchor } = computeSyncedPatch(values, key, val, group, anchorRef.current);
      anchorRef.current = nextAnchor;
      onChange(patch);
      return;
    }
    onChange(key, val);
  };

  const handlePaceBlur = () => {
    const paceMin = parseStrictPaceMinutes(values.pace);
    if (!paceMin) return;
    const suffix = group === 'SWIMMING' ? '/100m' : '/km';
    const formatted = formatMinutesToPaceLabel(paceMin, suffix);
    if (formatted && formatted !== values.pace) {
      setField('pace', formatted);
    }
  };

  // Convert km <-> m for Swimming view
  const swimDistanceMeters = values.distanceKm !== '' && values.distanceKm != null
    ? String(Math.round(parseFloat(values.distanceKm) * 1000))
    : '';

  const handleSwimMetersChange = (metersVal) => {
    if (metersVal === '') {
      setField('distanceKm', '');
      return;
    }
    const meters = parseFloat(metersVal);
    if (!Number.isNaN(meters)) {
      setField('distanceKm', String(meters / 1000));
    }
  };

  // 1. Grupo Corrida / Caminhada
  if (group === 'RUN_WALK') {
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-['IBM_Plex_Mono']">
          <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">
              {isPlanned ? L('Distância Alvo (km)', 'Target Distance (km)', 'Distancia Objetivo (km)') : L('Distância Real (km)', 'Actual Distance (km)', 'Distancia Real (km)')}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                step="0.1"
                value={values.distanceKm}
                onChange={(e) => setField('distanceKm', e.target.value)}
                placeholder="10.0"
                className="w-full text-base font-bold text-[#111827] dark:text-white bg-white dark:bg-[#0B1120] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">km</span>
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">
              {isPlanned ? L('Duração Estimada', 'Estimated Duration', 'Duración Estimada') : L('Tempo Real', 'Actual Time', 'Tiempo Real')}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                value={values.durationMinutes}
                onChange={(e) => setField('durationMinutes', e.target.value)}
                placeholder="50"
                className="w-full text-base font-bold text-[#111827] dark:text-white bg-white dark:bg-[#0B1120] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">min</span>
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase flex items-center justify-between gap-1">
              <span>{isPlanned ? L('Pace Alvo (min/km)', 'Target Pace (min/km)', 'Ritmo Objetivo (min/km)') : L('Pace Real (min/km)', 'Actual Pace (min/km)', 'Ritmo Real (min/km)')}</span>
              <span className="text-[9px] text-cyan-600 dark:text-cyan-400 font-bold">AUTO ⇄</span>
            </div>
            <input
              type="text"
              value={values.pace}
              onChange={(e) => setField('pace', e.target.value)}
              onBlur={handlePaceBlur}
              placeholder="04:30 /km"
              className="w-full mt-1 text-sm font-bold text-[#06B6D4] bg-white dark:bg-[#0B1120] px-2 py-1.5 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
            />
          </div>

          {isPlanned ? (
            <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">{L('Zona de FC', 'HR Zone', 'Zona de FC')}</div>
              <select
                value={values.heartRateZone}
                onChange={(e) => setField('heartRateZone', e.target.value)}
                className="w-full mt-1 text-xs font-bold text-[#F43F5E] bg-white dark:bg-[#0B1120] px-2 py-1.5 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              >
                <option value="ZONA 1">{L('ZONA 1 (< 130 bpm)', 'ZONE 1 (< 130 bpm)', 'ZONA 1 (< 130 bpm)')}</option>
                <option value="ZONA 2">{L('ZONA 2 (130 - 144 bpm)', 'ZONE 2 (130 - 144 bpm)', 'ZONA 2 (130 - 144 bpm)')}</option>
                <option value="ZONA 3">{L('ZONA 3 (145 - 159 bpm)', 'ZONE 3 (145 - 159 bpm)', 'ZONA 3 (145 - 159 bpm)')}</option>
                <option value="ZONA 4">{L('ZONA 4 (160 - 171 bpm)', 'ZONE 4 (160 - 171 bpm)', 'ZONA 4 (160 - 171 bpm)')}</option>
                <option value="ZONA 5">{L('ZONA 5 (> 172 bpm)', 'ZONE 5 (> 172 bpm)', 'ZONA 5 (> 172 bpm)')}</option>
              </select>
            </div>
          ) : (
            <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">{L('FC Média Real', 'Actual Avg HR', 'FC Media Real')}</div>
              <div className="flex items-center gap-1 mt-1">
                <input
                  type="number"
                  value={values.heartRateBpm}
                  onChange={(e) => setField('heartRateBpm', e.target.value)}
                  placeholder="165"
                  className="w-full text-base font-bold text-rose-600 dark:text-rose-400 bg-white dark:bg-[#0B1120] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
                />
                <span className="text-[10px] text-slate-500 dark:text-slate-400">bpm</span>
              </div>
            </div>
          )}

          <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">{L('Cadência (spm)', 'Cadence (spm)', 'Cadencia (spm)')}</div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                value={values.cadence}
                onChange={(e) => setField('cadence', e.target.value)}
                placeholder="180"
                className="w-full text-base font-bold text-[#111827] dark:text-white bg-white dark:bg-[#0B1120] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">spm</span>
            </div>
          </div>

          <div className={`p-3 rounded-lg border ${schema.highlightElevation ? 'bg-rose-50/70 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800' : 'bg-slate-50 dark:bg-[#1E293B] border-slate-200 dark:border-slate-700'}`}>
            <div className="text-[10px] text-slate-600 dark:text-slate-300 font-bold uppercase flex items-center gap-1">
              <Mountain className="w-3 h-3 text-rose-500" />
              {schema.highlightElevation ? L('Elevação (Trail/Hike)', 'Elevation (Trail/Hike)', 'Elevación (Trail/Hike)') : L('Elevação (m)', 'Elevation (m)', 'Elevación (m)')}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                value={values.elevationGainM}
                onChange={(e) => setField('elevationGainM', e.target.value)}
                placeholder={schema.highlightElevation ? '450' : '80'}
                className="w-full text-base font-bold text-[#111827] dark:text-white bg-white dark:bg-[#0B1120] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">m</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 font-['IBM_Plex_Mono']">
          {isPlanned && (
            <div className="bg-slate-50 dark:bg-[#1E293B] p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">{L('FC Alvo (bpm)', 'Target HR (bpm)', 'FC Objetivo (bpm)')}</span>
              <input
                type="number"
                value={values.heartRateBpm}
                onChange={(e) => setField('heartRateBpm', e.target.value)}
                placeholder="165"
                className="w-24 text-right text-sm font-bold text-rose-600 dark:text-rose-400 bg-white dark:bg-[#0B1120] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded"
              />
            </div>
          )}
          <div className="bg-slate-50 dark:bg-[#1E293B] p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">
              {isPlanned ? L('TSS Estimado', 'Estimated TSS', 'TSS Estimado') : L('TSS Real', 'Actual TSS', 'TSS Real')}
            </span>
            <input
              type="number"
              value={values.tss}
              onChange={(e) => setField('tss', e.target.value)}
              placeholder="70"
              className="w-24 text-right text-sm font-bold text-[#F97316] bg-white dark:bg-[#0B1120] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded"
            />
          </div>
        </div>
      </div>
    );
  }

  // 2. Grupo Ciclismo
  if (group === 'CYCLING') {
    return (
      <div className="space-y-3 font-['IBM_Plex_Mono']">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">
              {isPlanned ? L('Distância Alvo (km)', 'Target Distance (km)', 'Distancia Objetivo (km)') : L('Distância Real (km)', 'Actual Distance (km)', 'Distancia Real (km)')}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                step="0.1"
                value={values.distanceKm}
                onChange={(e) => setField('distanceKm', e.target.value)}
                placeholder="60.0"
                className="w-full text-base font-bold text-[#111827] dark:text-white bg-white dark:bg-[#0B1120] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">km</span>
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">
              {isPlanned ? L('Duração Estimada', 'Estimated Duration', 'Duración Estimada') : L('Tempo Real', 'Actual Time', 'Tiempo Real')}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                value={values.durationMinutes}
                onChange={(e) => setField('durationMinutes', e.target.value)}
                placeholder="120"
                className="w-full text-base font-bold text-[#111827] dark:text-white bg-white dark:bg-[#0B1120] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">min</span>
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase flex items-center justify-between gap-1">
              <span className="flex items-center gap-1">
                <Gauge className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
                {L('Velocidade Média', 'Avg Speed', 'Velocidad Media')}
              </span>
              <span className="text-[9px] text-cyan-600 dark:text-cyan-400 font-bold">AUTO ⇄</span>
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                step="0.1"
                value={values.avgSpeedKmh}
                onChange={(e) => setField('avgSpeedKmh', e.target.value)}
                placeholder="32.5"
                className="w-full text-base font-bold text-[#06B6D4] bg-white dark:bg-[#0B1120] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">km/h</span>
            </div>
          </div>

          <div className="bg-orange-50/70 dark:bg-orange-950/35 p-3 rounded-lg border border-orange-300 dark:border-orange-700/70">
            <div className="text-[10px] text-orange-900 dark:text-orange-300 font-bold uppercase flex items-center gap-1">
              <Zap className="w-3 h-3 text-[#F97316]" />
              {isPlanned ? L('Potência Alvo (W)', 'Target Power (W)', 'Potencia Objetivo (W)') : L('Potência Média (W)', 'Avg Power (W)', 'Potencia Media (W)')}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                value={values.powerWatts}
                onChange={(e) => setField('powerWatts', e.target.value)}
                placeholder="235"
                className="w-full text-base font-bold text-[#C2410C] dark:text-orange-300 bg-white dark:bg-[#0B1120] px-2 py-1 border border-orange-300 dark:border-orange-700/70 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-xs font-semibold text-orange-800 dark:text-orange-300">W</span>
            </div>
          </div>

          {isPlanned ? (
            <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">{L('Intensidade (% FTP)', 'Intensity (% FTP)', 'Intensidad (% FTP)')}</div>
              <div className="flex items-center gap-1 mt-1">
                <input
                  type="number"
                  value={values.ftpPercent}
                  onChange={(e) => setField('ftpPercent', e.target.value)}
                  placeholder="85"
                  className="w-full text-base font-bold text-[#111827] dark:text-white bg-white dark:bg-[#0B1120] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
                />
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">%</span>
              </div>
            </div>
          ) : (
            <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">{L('FC Média Real', 'Actual Avg HR', 'FC Media Real')}</div>
              <div className="flex items-center gap-1 mt-1">
                <input
                  type="number"
                  value={values.heartRateBpm}
                  onChange={(e) => setField('heartRateBpm', e.target.value)}
                  placeholder="148"
                  className="w-full text-base font-bold text-rose-600 dark:text-rose-400 bg-white dark:bg-[#0B1120] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
                />
                <span className="text-[10px] text-slate-500 dark:text-slate-400">bpm</span>
              </div>
            </div>
          )}

          <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">{L('Cadência (rpm)', 'Cadence (rpm)', 'Cadencia (rpm)')}</div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                value={values.cadence}
                onChange={(e) => setField('cadence', e.target.value)}
                placeholder="90"
                className="w-full text-base font-bold text-[#111827] dark:text-white bg-white dark:bg-[#0B1120] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">rpm</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-slate-50 dark:bg-[#1E293B] p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase flex items-center gap-1">
              <Mountain className="w-3 h-3 text-lime-700 dark:text-emerald-400" />
              {L('Altimetria (m)', 'Elevation (m)', 'Altimetría (m)')}
            </span>
            <input
              type="number"
              value={values.elevationGainM}
              onChange={(e) => setField('elevationGainM', e.target.value)}
              placeholder="850"
              className="w-24 text-right text-sm font-bold text-[#111827] dark:text-white bg-white dark:bg-[#0B1120] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded"
            />
          </div>

          <div className="bg-slate-50 dark:bg-[#1E293B] p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">
              {isPlanned ? L('TSS Estimado', 'Estimated TSS', 'TSS Estimado') : L('TSS Real', 'Actual TSS', 'TSS Real')}
            </span>
            <input
              type="number"
              value={values.tss}
              onChange={(e) => setField('tss', e.target.value)}
              placeholder="95"
              className="w-24 text-right text-sm font-bold text-[#F97316] bg-white dark:bg-[#0B1120] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded"
            />
          </div>
        </div>
      </div>
    );
  }

  // 3. Grupo Academia / Força / HIIT (Oculta mapa e pace)
  if (group === 'GYM_STRENGTH') {
    return (
      <div className="space-y-3 font-['IBM_Plex_Mono']">
        <div className="bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded-lg px-3 py-2 flex items-center gap-2 text-[11px] text-amber-900 dark:text-amber-200">
          <MapPinOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
          <span>{L('Modo Academia/Condicionamento: mapa GPS e pace ocultos. Foco em blocos, carga e RPE.', 'Gym/Conditioning Mode: GPS map and pace hidden. Focus on sets, load, and RPE.', 'Modo Gimnasio/Acondicionamiento: mapa GPS y ritmo ocultos. Enfoque en bloques, carga y RPE.')}</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">
              {isPlanned ? L('Duração Estimada', 'Estimated Duration', 'Duración Estimada') : L('Tempo Real', 'Actual Time', 'Tiempo Real')}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                value={values.durationMinutes}
                onChange={(e) => setField('durationMinutes', e.target.value)}
                placeholder="50"
                className="w-full text-base font-bold text-[#111827] dark:text-white bg-white dark:bg-[#0B1120] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">min</span>
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">
              {isPlanned ? L('RPE Alvo (1-10)', 'Target RPE (1-10)', 'RPE Objetivo (1-10)') : L('RPE Real (1-10)', 'Actual RPE (1-10)', 'RPE Real (1-10)')}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                min="1"
                max="10"
                value={isPlanned ? values.borgScale : values.rpe}
                onChange={(e) => setField(isPlanned ? 'borgScale' : 'rpe', e.target.value)}
                placeholder="8"
                className="w-full text-base font-bold text-amber-700 dark:text-amber-400 bg-white dark:bg-[#0B1120] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">/10</span>
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">
              {isPlanned ? L('TSS / Carga Est.', 'Est. TSS / Load', 'TSS / Carga Est.') : L('FC Média Real', 'Actual Avg HR', 'FC Media Real')}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                value={isPlanned ? values.tss : values.heartRateBpm}
                onChange={(e) => setField(isPlanned ? 'tss' : 'heartRateBpm', e.target.value)}
                placeholder={isPlanned ? '55' : '132'}
                className="w-full text-base font-bold text-[#111827] dark:text-white bg-white dark:bg-[#0B1120] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">{isPlanned ? 'pts' : 'bpm'}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 4. Grupo Natação
  if (group === 'SWIMMING') {
    return (
      <div className="space-y-3 font-['IBM_Plex_Mono']">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="bg-cyan-50/70 dark:bg-cyan-950/35 p-3 rounded-lg border border-cyan-200 dark:border-cyan-800/70">
            <div className="text-[10px] text-cyan-900 dark:text-cyan-300 font-bold uppercase flex items-center gap-1">
              <Waves className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
              {isPlanned ? L('Distância (m)', 'Distance (m)', 'Distancia (m)') : L('Distância Real (m)', 'Actual Distance (m)', 'Distancia Real (m)')}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                step="50"
                value={swimDistanceMeters}
                onChange={(e) => handleSwimMetersChange(e.target.value)}
                placeholder="2000"
                className="w-full text-base font-bold text-[#111827] dark:text-white bg-white dark:bg-[#0B1120] px-2 py-1 border border-cyan-300 dark:border-cyan-700 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-xs font-semibold text-cyan-800 dark:text-cyan-300">m</span>
            </div>
          </div>

          {schema.showPoolLength && isPlanned && (
            <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">{L('Tamanho da Piscina', 'Pool Length', 'Largo de Piscina')}</div>
              <select
                value={values.poolLengthMeters || '25'}
                onChange={(e) => setField('poolLengthMeters', e.target.value)}
                className="w-full mt-1 text-xs font-bold text-[#111827] dark:text-white bg-white dark:bg-[#0B1120] px-2 py-1.5 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              >
                <option value="25">{L('Piscina 25m', '25m Pool', 'Piscina 25m')}</option>
                <option value="50">{L('Piscina 50m (Olímpica)', '50m Pool (Olympic)', 'Piscina 50m (Olímpica)')}</option>
              </select>
            </div>
          )}

          <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase flex items-center justify-between gap-1">
              <span>{isPlanned ? L('Pace / 100m', 'Pace / 100m', 'Ritmo / 100m') : L('Pace Real / 100m', 'Actual Pace / 100m', 'Ritmo Real / 100m')}</span>
              <span className="text-[9px] text-cyan-600 dark:text-cyan-400 font-bold">AUTO ⇄</span>
            </div>
            <input
              type="text"
              value={values.pace}
              onChange={(e) => setField('pace', e.target.value)}
              onBlur={handlePaceBlur}
              placeholder="01:45 /100m"
              className="w-full mt-1 text-sm font-bold text-[#06B6D4] bg-white dark:bg-[#0B1120] px-2 py-1.5 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
            />
          </div>

          <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">
              {isPlanned ? L('Duração Estimada', 'Estimated Duration', 'Duración Estimada') : L('Tempo Real', 'Actual Time', 'Tiempo Real')}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                value={values.durationMinutes}
                onChange={(e) => setField('durationMinutes', e.target.value)}
                placeholder="45"
                className="w-full text-base font-bold text-[#111827] dark:text-white bg-white dark:bg-[#0B1120] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">min</span>
            </div>
          </div>

          {isPlanned && (
            <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">{L('Estilo de Nado', 'Swim Stroke', 'Estilo de Nado')}</div>
              <select
                value={values.swimStroke || 'Crawl / Livre'}
                onChange={(e) => setField('swimStroke', e.target.value)}
                className="w-full mt-1 text-xs font-bold text-[#111827] dark:text-white bg-white dark:bg-[#0B1120] px-2 py-1.5 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              >
                <option value="Crawl / Livre">{L('Crawl / Livre', 'Freestyle', 'Crol / Libre')}</option>
                <option value="Costas">{L('Costas', 'Backstroke', 'Espalda')}</option>
                <option value="Peito">{L('Peito', 'Breaststroke', 'Braza / Pecho')}</option>
                <option value="Borboleta">{L('Borboleta', 'Butterfly', 'Mariposa')}</option>
                <option value="Medley">{L('Medley', 'Individual Medley', 'Estilos / Medley')}</option>
                <option value="Educativos">{L('Educativos / Técnica', 'Drills / Technique', 'Técnica / Ejercicios')}</option>
              </select>
            </div>
          )}

          <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">
              {isPlanned ? L('TSS Estimado', 'Estimated TSS', 'TSS Estimado') : L('FC Média Real', 'Actual Avg HR', 'FC Media Real')}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                value={isPlanned ? values.tss : values.heartRateBpm}
                onChange={(e) => setField(isPlanned ? 'tss' : 'heartRateBpm', e.target.value)}
                placeholder={isPlanned ? '45' : '142'}
                className="w-full text-base font-bold text-[#111827] dark:text-white bg-white dark:bg-[#0B1120] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">{isPlanned ? 'pts' : 'bpm'}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 5. Fallback / Multisport summary fields
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-['IBM_Plex_Mono']">
      <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">
          {isPlanned ? L('Distância Total (km)', 'Total Distance (km)', 'Distancia Total (km)') : L('Dist. Real (km)', 'Actual Dist. (km)', 'Dist. Real (km)')}
        </div>
        <input
          type="number"
          step="0.1"
          value={values.distanceKm}
          onChange={(e) => setField('distanceKm', e.target.value)}
          placeholder="0.0"
          className="w-full mt-1 text-base font-bold text-[#111827] dark:text-white bg-white dark:bg-[#0B1120] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded"
        />
      </div>
      <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">
          {isPlanned ? L('Duração Total (min)', 'Total Duration (min)', 'Duración Total (min)') : L('Tempo Real (min)', 'Actual Time (min)', 'Tiempo Real (min)')}
        </div>
        <input
          type="number"
          value={values.durationMinutes}
          onChange={(e) => setField('durationMinutes', e.target.value)}
          placeholder="0"
          className="w-full mt-1 text-base font-bold text-[#111827] dark:text-white bg-white dark:bg-[#0B1120] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded"
        />
      </div>
      <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">
          {isPlanned ? L('FC Alvo (bpm)', 'Target HR (bpm)', 'FC Objetivo (bpm)') : L('FC Média (bpm)', 'Avg HR (bpm)', 'FC Media (bpm)')}
        </div>
        <input
          type="number"
          value={values.heartRateBpm}
          onChange={(e) => setField('heartRateBpm', e.target.value)}
          placeholder="155"
          className="w-full mt-1 text-base font-bold text-rose-600 dark:text-rose-400 bg-white dark:bg-[#0B1120] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded"
        />
      </div>
      <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">
          {isPlanned ? L('TSS Estimado', 'Estimated TSS', 'TSS Estimado') : L('TSS Real', 'Actual TSS', 'TSS Real')}
        </div>
        <input
          type="number"
          value={values.tss}
          onChange={(e) => setField('tss', e.target.value)}
          placeholder="140"
          className="w-full mt-1 text-base font-bold text-[#F97316] bg-white dark:bg-[#0B1120] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded"
        />
      </div>
    </div>
  );
}

/**
 * Structured Strength / HIIT / Conditioning blocks editor
 */
export function StrengthBlocksEditor({ blocks = [], onChange }) {
  const { L } = useI18n();
  const handleAddBlock = () => {
    onChange([...blocks, createDefaultStrengthBlock(blocks.length + 1)]);
  };

  const handleUpdate = (idx, field, val) => {
    const next = blocks.map((b, i) => (i === idx ? { ...b, [field]: val } : b));
    onChange(next);
  };

  const handleRemove = (idx) => {
    onChange(blocks.filter((_, i) => i !== idx));
  };

  return (
    <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-amber-200/80 dark:border-amber-700/50 space-y-3 shadow-xs">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
          <Dumbbell className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          {L('ESTRUTURA DE BLOCOS / EXERCÍCIOS (SÉRIES • REPS • CARGA • DESCANSO)', 'EXERCISE BLOCKS (SETS • REPS • LOAD • REST)', 'ESTRUCTURA DE BLOQUES / EJERCICIOS (SERIES • REPS • CARGA • DESCANSO)')}
        </div>
        <button
          type="button"
          onClick={handleAddBlock}
          className="px-3 py-1.5 bg-[#F97316] hover:bg-[#EA580C] text-white rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          {L('Adicionar Exercício / Bloco', 'Add Exercise / Block', 'Agregar Ejercicio / Bloque')}
        </button>
      </div>

      {blocks.length === 0 ? (
        <div className="p-4 border-2 border-dashed border-amber-200 dark:border-amber-700/50 rounded-xl text-center text-xs text-slate-500 dark:text-slate-400">
          {L('Nenhum bloco adicionado. Clique em "Adicionar Exercício / Bloco" para estruturar séries, repetições e carga.', 'No blocks added yet. Click "Add Exercise / Block" to structure sets, reps, and load.', 'Sin bloques añadidos. Haz clic en "Agregar Ejercicio / Bloque" para definir series, repeticiones y carga.')}
        </div>
      ) : (
        <div className="space-y-2.5">
          {blocks.map((blk, idx) => (
            <div key={blk.id || idx} className="bg-amber-50/40 dark:bg-amber-950/25 p-3 rounded-xl border border-amber-200/70 dark:border-amber-800/50 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={blk.blockName || ''}
                  onChange={(e) => handleUpdate(idx, 'blockName', e.target.value)}
                  placeholder={`${L('Bloco', 'Block', 'Bloque')} ${idx + 1}`}
                  className="text-xs font-bold font-['IBM_Plex_Mono'] text-amber-900 dark:text-amber-200 bg-white dark:bg-[#0B1120] px-2.5 py-1 rounded border border-amber-200 dark:border-amber-800/60 w-36"
                />
                <input
                  type="text"
                  value={blk.exerciseName || ''}
                  onChange={(e) => handleUpdate(idx, 'exerciseName', e.target.value)}
                  placeholder={L('Nome do exercício (ex: Agachamento Livre, Kettlebell Swing)', 'Exercise name (e.g. Back Squat, Kettlebell Swing)', 'Nombre del ejercicio (ej: Sentadilla, Kettlebell Swing)')}
                  className="flex-1 text-xs font-bold text-[#111827] dark:text-white bg-white dark:bg-[#0B1120] px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700"
                />
                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition cursor-pointer"
                  title={L('Remover exercício', 'Remove exercise', 'Eliminar ejercicio')}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-['IBM_Plex_Mono']">
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-0.5">{L('Séries', 'Sets', 'Series')}</label>
                  <input
                    type="text"
                    value={blk.sets || ''}
                    onChange={(e) => handleUpdate(idx, 'sets', e.target.value)}
                    placeholder="4"
                    className="w-full px-2 py-1 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded text-xs font-bold text-[#111827] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-0.5">{L('Repetições / Tempo', 'Reps / Time', 'Repeticiones / Tiempo')}</label>
                  <input
                    type="text"
                    value={blk.reps || ''}
                    onChange={(e) => handleUpdate(idx, 'reps', e.target.value)}
                    placeholder="10-12"
                    className="w-full px-2 py-1 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded text-xs font-bold text-[#111827] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-0.5">{L('Carga (kg)', 'Load (kg)', 'Carga (kg)')}</label>
                  <input
                    type="text"
                    value={blk.loadKg || ''}
                    onChange={(e) => handleUpdate(idx, 'loadKg', e.target.value)}
                    placeholder="60"
                    className="w-full px-2 py-1 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded text-xs font-bold text-amber-800 dark:text-amber-300"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-0.5">{L('Descanso (seg)', 'Rest (sec)', 'Descanso (seg)')}</label>
                  <input
                    type="text"
                    value={blk.restSeconds || ''}
                    onChange={(e) => handleUpdate(idx, 'restSeconds', e.target.value)}
                    placeholder="60s"
                    className="w-full px-2 py-1 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded text-xs font-bold text-[#111827] dark:text-white"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
