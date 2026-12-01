import React from 'react';
import { Plus, Trash2, Dumbbell, MapPinOff, Mountain, Waves, Gauge, Zap } from '../GoogleIcon';
import { createDefaultStrengthBlock } from '../../schemas/modalitySchema';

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
  const isPlanned = mode === 'planned';
  const group = schema.id;

  const setField = (key, val) => onChange(key, val);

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
          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div className="text-[10px] text-slate-500 font-bold uppercase">
              {isPlanned ? 'Distância Alvo (km)' : 'Distância Real (km)'}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                step="0.1"
                value={values.distanceKm}
                onChange={(e) => setField('distanceKm', e.target.value)}
                placeholder="10.0"
                className="w-full text-base font-bold text-[#111827] bg-white px-2 py-1 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-xs font-semibold text-slate-500">km</span>
            </div>
          </div>

          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div className="text-[10px] text-slate-500 font-bold uppercase">
              {isPlanned ? 'Duração Estimada' : 'Tempo Real'}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                value={values.durationMinutes}
                onChange={(e) => setField('durationMinutes', e.target.value)}
                placeholder="50"
                className="w-full text-base font-bold text-[#111827] bg-white px-2 py-1 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-xs font-semibold text-slate-500">min</span>
            </div>
          </div>

          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div className="text-[10px] text-slate-500 font-bold uppercase">
              {isPlanned ? 'Pace Alvo (min/km)' : 'Pace Real (min/km)'}
            </div>
            <input
              type="text"
              value={values.pace}
              onChange={(e) => setField('pace', e.target.value)}
              placeholder="04:30 /km"
              className="w-full mt-1 text-sm font-bold text-[#06B6D4] bg-white px-2 py-1.5 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
            />
          </div>

          {isPlanned ? (
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div className="text-[10px] text-slate-500 font-bold uppercase">Zona de FC</div>
              <select
                value={values.heartRateZone}
                onChange={(e) => setField('heartRateZone', e.target.value)}
                className="w-full mt-1 text-xs font-bold text-[#F43F5E] bg-white px-2 py-1.5 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              >
                <option value="ZONA 1">ZONA 1 (&lt; 130 bpm)</option>
                <option value="ZONA 2">ZONA 2 (130 - 144 bpm)</option>
                <option value="ZONA 3">ZONA 3 (145 - 159 bpm)</option>
                <option value="ZONA 4">ZONA 4 (160 - 171 bpm)</option>
                <option value="ZONA 5">ZONA 5 (&gt; 172 bpm)</option>
              </select>
            </div>
          ) : (
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div className="text-[10px] text-slate-500 font-bold uppercase">FC Média Real</div>
              <div className="flex items-center gap-1 mt-1">
                <input
                  type="number"
                  value={values.heartRateBpm}
                  onChange={(e) => setField('heartRateBpm', e.target.value)}
                  placeholder="165"
                  className="w-full text-base font-bold text-rose-600 bg-white px-2 py-1 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
                />
                <span className="text-[10px] text-slate-500">bpm</span>
              </div>
            </div>
          )}

          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div className="text-[10px] text-slate-500 font-bold uppercase">Cadência (spm)</div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                value={values.cadence}
                onChange={(e) => setField('cadence', e.target.value)}
                placeholder="180"
                className="w-full text-base font-bold text-[#111827] bg-white px-2 py-1 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-[10px] font-semibold text-slate-500">spm</span>
            </div>
          </div>

          <div className={`p-3 rounded-lg border ${schema.highlightElevation ? 'bg-rose-50/70 border-rose-300' : 'bg-slate-50 border-slate-200'}`}>
            <div className="text-[10px] text-slate-600 font-bold uppercase flex items-center gap-1">
              <Mountain className="w-3 h-3 text-rose-500" />
              {schema.highlightElevation ? 'Elevação (Trail/Hike)' : 'Elevação (m)'}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                value={values.elevationGainM}
                onChange={(e) => setField('elevationGainM', e.target.value)}
                placeholder={schema.highlightElevation ? '450' : '80'}
                className="w-full text-base font-bold text-[#111827] bg-white px-2 py-1 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-xs font-semibold text-slate-500">m</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 font-['IBM_Plex_Mono']">
          {isPlanned && (
            <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 flex items-center justify-between gap-2">
              <span className="text-[10px] text-slate-500 font-bold uppercase">FC Alvo (bpm)</span>
              <input
                type="number"
                value={values.heartRateBpm}
                onChange={(e) => setField('heartRateBpm', e.target.value)}
                placeholder="165"
                className="w-24 text-right text-sm font-bold text-rose-600 bg-white px-2 py-1 border border-slate-300 rounded"
              />
            </div>
          )}
          <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 flex items-center justify-between gap-2">
            <span className="text-[10px] text-slate-500 font-bold uppercase">
              {isPlanned ? 'TSS Estimado' : 'TSS Real'}
            </span>
            <input
              type="number"
              value={values.tss}
              onChange={(e) => setField('tss', e.target.value)}
              placeholder="70"
              className="w-24 text-right text-sm font-bold text-[#F97316] bg-white px-2 py-1 border border-slate-300 rounded"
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
          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div className="text-[10px] text-slate-500 font-bold uppercase">
              {isPlanned ? 'Distância Alvo (km)' : 'Distância Real (km)'}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                step="0.1"
                value={values.distanceKm}
                onChange={(e) => setField('distanceKm', e.target.value)}
                placeholder="60.0"
                className="w-full text-base font-bold text-[#111827] bg-white px-2 py-1 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-xs font-semibold text-slate-500">km</span>
            </div>
          </div>

          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div className="text-[10px] text-slate-500 font-bold uppercase">
              {isPlanned ? 'Duração Estimada' : 'Tempo Real'}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                value={values.durationMinutes}
                onChange={(e) => setField('durationMinutes', e.target.value)}
                placeholder="120"
                className="w-full text-base font-bold text-[#111827] bg-white px-2 py-1 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-xs font-semibold text-slate-500">min</span>
            </div>
          </div>

          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div className="text-[10px] text-slate-500 font-bold uppercase flex items-center gap-1">
              <Gauge className="w-3 h-3 text-cyan-600" />
              Velocidade Média
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                step="0.1"
                value={values.avgSpeedKmh}
                onChange={(e) => setField('avgSpeedKmh', e.target.value)}
                placeholder="32.5"
                className="w-full text-base font-bold text-[#06B6D4] bg-white px-2 py-1 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-[10px] font-semibold text-slate-500">km/h</span>
            </div>
          </div>

          <div className="bg-orange-50/70 p-3 rounded-lg border border-orange-300">
            <div className="text-[10px] text-orange-900 font-bold uppercase flex items-center gap-1">
              <Zap className="w-3 h-3 text-[#F97316]" />
              {isPlanned ? 'Potência Alvo (W)' : 'Potência Média (W)'}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                value={values.powerWatts}
                onChange={(e) => setField('powerWatts', e.target.value)}
                placeholder="235"
                className="w-full text-base font-bold text-[#C2410C] bg-white px-2 py-1 border border-orange-300 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-xs font-semibold text-orange-800">W</span>
            </div>
          </div>

          {isPlanned ? (
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div className="text-[10px] text-slate-500 font-bold uppercase">Intensidade (% FTP)</div>
              <div className="flex items-center gap-1 mt-1">
                <input
                  type="number"
                  value={values.ftpPercent}
                  onChange={(e) => setField('ftpPercent', e.target.value)}
                  placeholder="85"
                  className="w-full text-base font-bold text-[#111827] bg-white px-2 py-1 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
                />
                <span className="text-xs font-semibold text-slate-500">%</span>
              </div>
            </div>
          ) : (
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div className="text-[10px] text-slate-500 font-bold uppercase">FC Média Real</div>
              <div className="flex items-center gap-1 mt-1">
                <input
                  type="number"
                  value={values.heartRateBpm}
                  onChange={(e) => setField('heartRateBpm', e.target.value)}
                  placeholder="148"
                  className="w-full text-base font-bold text-rose-600 bg-white px-2 py-1 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
                />
                <span className="text-[10px] text-slate-500">bpm</span>
              </div>
            </div>
          )}

          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div className="text-[10px] text-slate-500 font-bold uppercase">Cadência (rpm)</div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                value={values.cadence}
                onChange={(e) => setField('cadence', e.target.value)}
                placeholder="90"
                className="w-full text-base font-bold text-[#111827] bg-white px-2 py-1 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-[10px] font-semibold text-slate-500">rpm</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 flex items-center justify-between gap-2">
            <span className="text-[10px] text-slate-500 font-bold uppercase flex items-center gap-1">
              <Mountain className="w-3 h-3 text-lime-700" />
              Altimetria (m)
            </span>
            <input
              type="number"
              value={values.elevationGainM}
              onChange={(e) => setField('elevationGainM', e.target.value)}
              placeholder="850"
              className="w-24 text-right text-sm font-bold text-[#111827] bg-white px-2 py-1 border border-slate-300 rounded"
            />
          </div>

          <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 flex items-center justify-between gap-2">
            <span className="text-[10px] text-slate-500 font-bold uppercase">
              {isPlanned ? 'TSS Estimado' : 'TSS Real'}
            </span>
            <input
              type="number"
              value={values.tss}
              onChange={(e) => setField('tss', e.target.value)}
              placeholder="95"
              className="w-24 text-right text-sm font-bold text-[#F97316] bg-white px-2 py-1 border border-slate-300 rounded"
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
        <div className="bg-amber-50/70 border border-amber-200 rounded-lg px-3 py-2 flex items-center gap-2 text-[11px] text-amber-900">
          <MapPinOff className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span>Modo Academia/Condicionamento: mapa GPS e pace ocultos. Foco em blocos, carga e RPE.</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div className="text-[10px] text-slate-500 font-bold uppercase">
              {isPlanned ? 'Duração Estimada' : 'Tempo Real'}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                value={values.durationMinutes}
                onChange={(e) => setField('durationMinutes', e.target.value)}
                placeholder="50"
                className="w-full text-base font-bold text-[#111827] bg-white px-2 py-1 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-xs font-semibold text-slate-500">min</span>
            </div>
          </div>

          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div className="text-[10px] text-slate-500 font-bold uppercase">
              {isPlanned ? 'RPE Alvo (1-10)' : 'RPE Real (1-10)'}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                min="1"
                max="10"
                value={isPlanned ? values.borgScale : values.rpe}
                onChange={(e) => setField(isPlanned ? 'borgScale' : 'rpe', e.target.value)}
                placeholder="8"
                className="w-full text-base font-bold text-amber-700 bg-white px-2 py-1 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-xs font-semibold text-slate-500">/10</span>
            </div>
          </div>

          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div className="text-[10px] text-slate-500 font-bold uppercase">
              {isPlanned ? 'TSS / Carga Est.' : 'FC Média Real'}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                value={isPlanned ? values.tss : values.heartRateBpm}
                onChange={(e) => setField(isPlanned ? 'tss' : 'heartRateBpm', e.target.value)}
                placeholder={isPlanned ? '55' : '132'}
                className="w-full text-base font-bold text-[#111827] bg-white px-2 py-1 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-[10px] font-semibold text-slate-500">{isPlanned ? 'pts' : 'bpm'}</span>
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
          <div className="bg-cyan-50/70 p-3 rounded-lg border border-cyan-200">
            <div className="text-[10px] text-cyan-900 font-bold uppercase flex items-center gap-1">
              <Waves className="w-3 h-3 text-cyan-600" />
              {isPlanned ? 'Distância (m)' : 'Distância Real (m)'}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                step="50"
                value={swimDistanceMeters}
                onChange={(e) => handleSwimMetersChange(e.target.value)}
                placeholder="2000"
                className="w-full text-base font-bold text-[#111827] bg-white px-2 py-1 border border-cyan-300 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-xs font-semibold text-cyan-800">m</span>
            </div>
          </div>

          {schema.showPoolLength && isPlanned && (
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div className="text-[10px] text-slate-500 font-bold uppercase">Tamanho da Piscina</div>
              <select
                value={values.poolLengthMeters || '25'}
                onChange={(e) => setField('poolLengthMeters', e.target.value)}
                className="w-full mt-1 text-xs font-bold text-[#111827] bg-white px-2 py-1.5 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              >
                <option value="25">Piscina 25m</option>
                <option value="50">Piscina 50m (Olímpica)</option>
              </select>
            </div>
          )}

          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div className="text-[10px] text-slate-500 font-bold uppercase">
              {isPlanned ? 'Pace / 100m' : 'Pace Real / 100m'}
            </div>
            <input
              type="text"
              value={values.pace}
              onChange={(e) => setField('pace', e.target.value)}
              placeholder="01:45 /100m"
              className="w-full mt-1 text-sm font-bold text-[#06B6D4] bg-white px-2 py-1.5 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
            />
          </div>

          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div className="text-[10px] text-slate-500 font-bold uppercase">
              {isPlanned ? 'Duração Estimada' : 'Tempo Real'}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                value={values.durationMinutes}
                onChange={(e) => setField('durationMinutes', e.target.value)}
                placeholder="45"
                className="w-full text-base font-bold text-[#111827] bg-white px-2 py-1 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-xs font-semibold text-slate-500">min</span>
            </div>
          </div>

          {isPlanned && (
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div className="text-[10px] text-slate-500 font-bold uppercase">Estilo de Nado</div>
              <select
                value={values.swimStroke || 'Crawl / Livre'}
                onChange={(e) => setField('swimStroke', e.target.value)}
                className="w-full mt-1 text-xs font-bold text-[#111827] bg-white px-2 py-1.5 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              >
                <option value="Crawl / Livre">Crawl / Livre</option>
                <option value="Costas">Costas</option>
                <option value="Peito">Peito</option>
                <option value="Borboleta">Borboleta</option>
                <option value="Medley">Medley</option>
                <option value="Educativos">Educativos / Técnica</option>
              </select>
            </div>
          )}

          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div className="text-[10px] text-slate-500 font-bold uppercase">
              {isPlanned ? 'TSS Estimado' : 'FC Média Real'}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                value={isPlanned ? values.tss : values.heartRateBpm}
                onChange={(e) => setField(isPlanned ? 'tss' : 'heartRateBpm', e.target.value)}
                placeholder={isPlanned ? '45' : '142'}
                className="w-full text-base font-bold text-[#111827] bg-white px-2 py-1 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <span className="text-[10px] font-semibold text-slate-500">{isPlanned ? 'pts' : 'bpm'}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 5. Fallback / Multisport summary fields
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-['IBM_Plex_Mono']">
      <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
        <div className="text-[10px] text-slate-500 font-bold uppercase">
          {isPlanned ? 'Distância Total (km)' : 'Dist. Real (km)'}
        </div>
        <input
          type="number"
          step="0.1"
          value={values.distanceKm}
          onChange={(e) => setField('distanceKm', e.target.value)}
          placeholder="0.0"
          className="w-full mt-1 text-base font-bold text-[#111827] bg-white px-2 py-1 border border-slate-300 rounded"
        />
      </div>
      <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
        <div className="text-[10px] text-slate-500 font-bold uppercase">
          {isPlanned ? 'Duração Total (min)' : 'Tempo Real (min)'}
        </div>
        <input
          type="number"
          value={values.durationMinutes}
          onChange={(e) => setField('durationMinutes', e.target.value)}
          placeholder="0"
          className="w-full mt-1 text-base font-bold text-[#111827] bg-white px-2 py-1 border border-slate-300 rounded"
        />
      </div>
      <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
        <div className="text-[10px] text-slate-500 font-bold uppercase">
          {isPlanned ? 'FC Alvo (bpm)' : 'FC Média (bpm)'}
        </div>
        <input
          type="number"
          value={values.heartRateBpm}
          onChange={(e) => setField('heartRateBpm', e.target.value)}
          placeholder="155"
          className="w-full mt-1 text-base font-bold text-rose-600 bg-white px-2 py-1 border border-slate-300 rounded"
        />
      </div>
      <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
        <div className="text-[10px] text-slate-500 font-bold uppercase">
          {isPlanned ? 'TSS Estimado' : 'TSS Real'}
        </div>
        <input
          type="number"
          value={values.tss}
          onChange={(e) => setField('tss', e.target.value)}
          placeholder="140"
          className="w-full mt-1 text-base font-bold text-[#F97316] bg-white px-2 py-1 border border-slate-300 rounded"
        />
      </div>
    </div>
  );
}

/**
 * Structured Strength / HIIT / Conditioning blocks editor
 */
export function StrengthBlocksEditor({ blocks = [], onChange }) {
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
    <div className="bg-white p-4 rounded-xl border border-amber-200/80 space-y-3 shadow-xs">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-amber-800 uppercase tracking-wider flex items-center gap-1.5">
          <Dumbbell className="w-4 h-4 text-amber-600" />
          ESTRUTURA DE BLOCOS / EXERCÍCIOS (SÉRIES • REPS • CARGA • DESCANSO)
        </div>
        <button
          type="button"
          onClick={handleAddBlock}
          className="px-3 py-1.5 bg-[#F97316] hover:bg-[#EA580C] text-white rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Adicionar Exercício / Bloco
        </button>
      </div>

      {blocks.length === 0 ? (
        <div className="p-4 border-2 border-dashed border-amber-200 rounded-xl text-center text-xs text-slate-500">
          Nenhum bloco adicionado. Clique em "Adicionar Exercício / Bloco" para estruturar séries, repetições e carga.
        </div>
      ) : (
        <div className="space-y-2.5">
          {blocks.map((blk, idx) => (
            <div key={blk.id || idx} className="bg-amber-50/40 p-3 rounded-xl border border-amber-200/70 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={blk.blockName || ''}
                  onChange={(e) => handleUpdate(idx, 'blockName', e.target.value)}
                  placeholder={`Bloco ${idx + 1}`}
                  className="text-xs font-bold font-['IBM_Plex_Mono'] text-amber-900 bg-white px-2.5 py-1 rounded border border-amber-200 w-36"
                />
                <input
                  type="text"
                  value={blk.exerciseName || ''}
                  onChange={(e) => handleUpdate(idx, 'exerciseName', e.target.value)}
                  placeholder="Nome do exercício (ex: Agachamento Livre, Kettlebell Swing)"
                  className="flex-1 text-xs font-bold text-[#111827] bg-white px-2.5 py-1 rounded border border-slate-300"
                />
                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                  title="Remover exercício"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-['IBM_Plex_Mono']">
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase mb-0.5">Séries</label>
                  <input
                    type="text"
                    value={blk.sets || ''}
                    onChange={(e) => handleUpdate(idx, 'sets', e.target.value)}
                    placeholder="4"
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-bold text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase mb-0.5">Repetições / Tempo</label>
                  <input
                    type="text"
                    value={blk.reps || ''}
                    onChange={(e) => handleUpdate(idx, 'reps', e.target.value)}
                    placeholder="10-12"
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-bold text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase mb-0.5">Carga (kg)</label>
                  <input
                    type="text"
                    value={blk.loadKg || ''}
                    onChange={(e) => handleUpdate(idx, 'loadKg', e.target.value)}
                    placeholder="60"
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-bold text-amber-800"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase mb-0.5">Descanso (seg)</label>
                  <input
                    type="text"
                    value={blk.restSeconds || ''}
                    onChange={(e) => handleUpdate(idx, 'restSeconds', e.target.value)}
                    placeholder="60s"
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-bold text-[#111827]"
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
